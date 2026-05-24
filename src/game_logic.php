<?php
require_once 'db.php';

/**
 * Calculates offline resource generation based on elapsed time and base stats.
 * Modifies the database to reflect the new totals.
 */
function updateCountryResources($pdo, $countryId) {
    // 1. Fetch current country data
    $stmt = $pdo->prepare("SELECT * FROM countries WHERE id = ?");
    $stmt->execute([$countryId]);
    $country = $stmt->fetch();

    if (!$country) return false;

    // 2. Calculate elapsed time
    $lastUpdated = strtotime($country['last_updated']);
    $now = time();
    $elapsedSeconds = $now - $lastUpdated;

    if ($elapsedSeconds <= 0) return $country; // No update needed

    // 3. Define calculation formulas (based on population, size, development)
    // These are example formulas; you can tweak them later for balance
    $goldRatePerSecond = ($country['population'] * 0.01) + ($country['development'] * 0.1);
    $fundsRatePerSecond = ($country['population'] * 0.005) + ($country['size'] * 0.05);
    $armiesRatePerSecond = ($country['population'] * 0.001);
    
    // Base diplomacy rate
    $diplomacyRatePerSecond = ($country['development'] * 0.05) + ($country['size'] * 0.01);

    // 4. Calculate war penalty for diplomacy
    $stmtWar = $pdo->prepare("SELECT COUNT(*) FROM wars WHERE country_id_1 = ? OR country_id_2 = ?");
    $stmtWar->execute([$countryId, $countryId]);
    $warCount = $stmtWar->fetchColumn();

    // Penalty: -10% rate per war. Can go negative if in too many wars.
    $diplomacyRatePerSecond -= ($warCount * ($diplomacyRatePerSecond * 0.1));

    // 5. Calculate generated amounts (rounded off per requirement)
    $generatedGold = round($goldRatePerSecond * $elapsedSeconds);
    $generatedFunds = round($fundsRatePerSecond * $elapsedSeconds);
    $generatedArmies = round($armiesRatePerSecond * $elapsedSeconds);
    $generatedDiplomacy = round($diplomacyRatePerSecond * $elapsedSeconds);

    // 6. Update database with new totals
    $updateStmt = $pdo->prepare("
        UPDATE countries 
        SET 
            gold = gold + ?, 
            funds = funds + ?, 
            armies = armies + ?,
            diplomacy_points = diplomacy_points + ?,
            last_updated = CURRENT_TIMESTAMP
        WHERE id = ?
    ");
    $updateStmt->execute([
        $generatedGold, 
        $generatedFunds, 
        $generatedArmies, 
        $generatedDiplomacy,
        $countryId
    ]);

    // 7. Return the updated country data
    $stmt->execute([$countryId]);
    return $stmt->fetch();
}

/**
 * Gets recruitment info for UI display
 */
function getRecruitInfo($country) {
    $armiesGained = round($country['population'] * 0.05); 
    $fundsCost = $armiesGained * 2; 
    $goldCost = round($fundsCost / 10);
    
    return [
        'armies_gained' => $armiesGained,
        'funds_cost' => $fundsCost,
        'gold_cost' => $goldCost
    ];
}


/**
 * Simulates AI actions (specifically attacking the player).
 * Returns true if an attack occurred, false otherwise.
 */
function processAIAttacks($pdo, $playerId) {
    // Basic AI parameters
    $attackChance = 0.20; // 20% chance an attack happens when checked
    $maxAttackForceRatio = 0.20; // Enemy uses at most 1/5th of their army
    
    // Only process AI rarely to avoid constantly hitting the DB on every single poll
    // (This is a simple implementation. A real game might use a cron job).
    if (rand(1, 100) > ($attackChance * 100)) {
        return false; 
    }

    // 1. Get all countries NOT owned by the player
    $stmt = $pdo->prepare("SELECT id FROM countries WHERE player_id IS NULL OR player_id != ?");
    $stmt->execute([$playerId]);
    $enemyCountries = $stmt->fetchAll(PDO::FETCH_COLUMN);
    
    if (empty($enemyCountries)) return false;

    // 2. Pick a random enemy to attack
    $attackerId = $enemyCountries[array_rand($enemyCountries)];
    $attacker = updateCountryResources($pdo, $attackerId); // Make sure their army is current

    // 3. Determine attack force (up to 1/5th)
    $maxForce = floor($attacker['armies'] * $maxAttackForceRatio);
    if ($maxForce < 10) return false; // Don't bother with tiny attacks

    // Let's say they use their full allowed max force for simplicity
    $attackForce = $maxForce; 

    // 4. Find a player country to target
    $stmt = $pdo->prepare("SELECT id, name FROM countries WHERE player_id = ?");
    $stmt->execute([$playerId]);
    $playerCountries = $stmt->fetchAll();
    
    if (empty($playerCountries)) return false; // Game over state anyway
    
    $targetCountry = $playerCountries[array_rand($playerCountries)];
    $defender = updateCountryResources($pdo, $targetCountry['id']);

    // 5. Resolve Combat
    $remainingArmies = abs($attackForce - $defender['armies']);
    
    $pdo->beginTransaction();
    try {
        if ($attackForce > $defender['armies']) {
            // AI Wins! Player loses this country
            $stmt = $pdo->prepare("UPDATE countries SET player_id = NULL, armies = ?, is_starting_country = 0 WHERE id = ?");
            $stmt->execute([$remainingArmies, $defender['id']]);
            
            // Deduct force from attacker
            $stmt = $pdo->prepare("UPDATE countries SET armies = armies - ? WHERE id = ?");
            $stmt->execute([$attackForce, $attackerId]);
            
            $pdo->commit();
            return [
                'occurred' => true,
                'message' => "ALERT! {$attacker['name']} attacked {$defender['name']} with $attackForce armies and WON! You lost the territory."
            ];
            
        } else {
            // Player Wins/Ties (defends successfully)
            $stmt = $pdo->prepare("UPDATE countries SET armies = ? WHERE id = ?");
            $stmt->execute([$remainingArmies, $defender['id']]);
            
            // Deduct force from attacker
            $stmt = $pdo->prepare("UPDATE countries SET armies = armies - ? WHERE id = ?");
            $stmt->execute([$attackForce, $attackerId]);
            
            $pdo->commit();
            return [
                'occurred' => true,
                'message' => "ALERT! {$attacker['name']} attacked {$defender['name']} with $attackForce armies but your defenses held!"
            ];
        }
    } catch (Exception $e) {
        $pdo->rollBack();
        return false;
    }
}

/**
 * Handles local recruitment (Funds + Gold)
 */
function recruitLocal($pdo, $countryId) {
    // 1. Ensure resources are up to date
    $country = updateCountryResources($pdo, $countryId);
    if (!$country) return ['status' => 'error', 'message' => 'Country not found'];

    // 2. Check cooldown (3 minutes = 180 seconds)
    if ($country['last_local_recruit']) {
        $lastRecruit = strtotime($country['last_local_recruit']);
        if ((time() - $lastRecruit) < 180) {
            $remaining = 180 - (time() - $lastRecruit);
            return ['status' => 'error', 'message' => "Cooldown active. Wait $remaining seconds."];
        }
    }

    // 3. Calculate costs and gains
    $info = getRecruitInfo($country);
    $armiesGained = $info['armies_gained'];
    $fundsCost = $info['funds_cost'];
    $goldCost = $info['gold_cost'];

    // 4. Check if enough resources
    if ($country['funds'] < $fundsCost || $country['gold'] < $goldCost) {
        return ['status' => 'error', 'message' => 'Not enough resources for local recruitment.'];
    }

    // 5. Execute transaction
    $stmt = $pdo->prepare("
        UPDATE countries 
        SET 
            funds = funds - ?, 
            gold = gold - ?, 
            armies = armies + ?,
            last_local_recruit = CURRENT_TIMESTAMP
        WHERE id = ?
    ");
    $stmt->execute([$fundsCost, $goldCost, $armiesGained, $countryId]);

    return ['status' => 'success', 'message' => "Successfully recruited $armiesGained armies in {$country['name']}."];
}

/**
 * Handles diplomatic recruitment (Diplomacy points on foreign lands)
 */
function recruitDiplomatic($pdo, $playerId, $targetCountryId) {
    // 1. Ensure resources are up to date
    $targetCountry = updateCountryResources($pdo, $targetCountryId);

    // Get the player's main country (assuming they only have one for now to draw diplomacy from)
    // In a more complex game, diplomacy might be a player-level resource, not country-level.
    // For this prototype, we'll draw it from their first owned country.
    $stmt = $pdo->prepare("SELECT * FROM countries WHERE player_id = ? LIMIT 1");
    $stmt->execute([$playerId]);
    $playerCountry = $stmt->fetch();
    
    if (!$playerCountry || !$targetCountry) return ['status' => 'error', 'message' => 'Invalid countries'];
    if ($targetCountry['player_id'] == $playerId) return ['status' => 'error', 'message' => 'Cannot use diplomacy on your own country. Use local recruit.'];

    // 2. Calculate costs and gains
    $diplomacyCost = 50; 
    $armiesGained = 20;

    if ($playerCountry['diplomacy_points'] < $diplomacyCost) {
         return ['status' => 'error', 'message' => 'Not enough diplomacy points.'];
    }
    
    // Optionally: check if target country even has enough armies to be bribed away
    if ($targetCountry['armies'] < $armiesGained) {
         return ['status' => 'error', 'message' => "{$targetCountry['name']} does not have enough armies to recruit."];
    }

    // 3. Execute transaction
    // Deduct diplomacy from player, deduct armies from target, add armies to player
    $pdo->beginTransaction();
    try {
        $pdo->prepare("UPDATE countries SET diplomacy_points = diplomacy_points - ? WHERE id = ?")->execute([$diplomacyCost, $playerCountry['id']]);
        $pdo->prepare("UPDATE countries SET armies = armies - ? WHERE id = ?")->execute([$armiesGained, $targetCountry['id']]);
        $pdo->prepare("UPDATE countries SET armies = armies + ? WHERE id = ?")->execute([$armiesGained, $playerCountry['id']]);
        $pdo->commit();
        return ['status' => 'success', 'message' => "Successfully bribed $armiesGained armies away from {$targetCountry['name']}."];
    } catch (Exception $e) {
        $pdo->rollBack();
        return ['status' => 'error', 'message' => 'Failed to process recruitment.'];
    }
}
?>