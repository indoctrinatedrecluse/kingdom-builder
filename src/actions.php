<?php
require_once 'db.php';
require_once 'game_logic.php';

header('Content-Type: application/json');

$action = $_GET['action'] ?? '';
$countryId = $_GET['country_id'] ?? null;
// Hardcode player ID to 1 for the prototype
$playerId = 1; 

switch ($action) {
    case 'start_game':
        if (!$countryId) {
            echo json_encode(['status' => 'error', 'message' => 'Missing country ID']);
            break;
        }
        // Check if country is already owned
        $stmt = $pdo->prepare("SELECT player_id FROM countries WHERE id = ?");
        $stmt->execute([$countryId]);
        if ($stmt->fetchColumn() !== null) {
            echo json_encode(['status' => 'error', 'message' => 'This country is already owned. Please choose another.']);
            break;
        }
        // Assign country to player and mark as starting country
        $stmt = $pdo->prepare("UPDATE countries SET player_id = ?, is_starting_country = 1, last_updated = CURRENT_TIMESTAMP WHERE id = ?");
        $stmt->execute([$playerId, $countryId]);
        echo json_encode(['status' => 'success', 'message' => 'Your empire has begun!']);
        break;

    case 'get_state':
        // When getting the state, we first update the resources for the requested country
        // to simulate real-time generation.
        if ($countryId) {
            // Fetch single country info
            $country = updateCountryResources($pdo, $countryId);
            
            // Format for output (e.g., determine owner string)
            $owner = ($country['player_id'] == $playerId) ? 'You' : ($country['player_id'] ? 'Player '.$country['player_id'] : 'None');
            
            // Get cooldown info
            $cooldownRemaining = 0;
            if ($country['last_local_recruit']) {
                $lastRecruit = strtotime($country['last_local_recruit']);
                $elapsed = time() - $lastRecruit;
                if ($elapsed < 180) {
                    $cooldownRemaining = 180 - $elapsed;
                }
            }

            // Get recruitment preview
            $recruitInfo = getRecruitInfo($country);

            echo json_encode([
                'status' => 'success', 
                'data' => [
                    'owner' => $owner,
                    'is_owned_by_player' => ($country['player_id'] == $playerId),
                    'is_starting_country' => (bool)$country['is_starting_country'],
                    'gold' => $country['gold'],
                    'funds' => $country['funds'],
                    'armies' => $country['armies'],
                    'diplomacy' => $country['diplomacy_points'],
                    'cooldown_remaining' => $cooldownRemaining,
                    'recruit_preview' => $recruitInfo
                ]
            ]);
        } else {
            // Fetch global player stats
            require_once 'game_state.php';
            // First, update all owned countries to get accurate totals (expensive, but necessary for accurate top bar)
            $stmt = $pdo->prepare("SELECT id FROM countries WHERE player_id = ?");
            $stmt->execute([$playerId]);
            while ($row = $stmt->fetch()) {
                updateCountryResources($pdo, $row['id']);
            }
            
            $stats = getPlayerState($pdo, $playerId);
            
            // --- AI Attack Check ---
            $aiEvent = null;
            if ($stats['total_population'] > 0) { // Only if game has started
                $aiAttackResult = processAIAttacks($pdo, $playerId);
                if ($aiAttackResult) {
                     $aiEvent = $aiAttackResult['message'];
                     
                     // Re-fetch stats after an attack to ensure the UI updates correctly
                     $stats = getPlayerState($pdo, $playerId);
                     
                     if ($stats['total_armies'] <= 0) {
                         echo json_encode([
                             'status' => 'game_over', 
                             'message' => $aiEvent . ' Your total armies have reached zero. Your empire has fallen.',
                             'data' => $stats
                         ]);
                         exit;
                     }
                }
            }
            // -----------------------
            
            echo json_encode(['status' => 'success', 'data' => $stats, 'ai_event' => $aiEvent]);
        }
        break;
        
    case 'get_map_colors':
        // Returns the colors for all countries for the frontend to paint the map
        $stmt = $pdo->query("SELECT svg_id, player_id, is_starting_country FROM countries");
        $countries = $stmt->fetchAll();
        
        $colorData = [];
        foreach ($countries as $c) {
            if ($c['player_id'] == $playerId) {
                if ($c['is_starting_country']) {
                    $colorData[$c['svg_id']] = 'black';
                } else {
                    $colorData[$c['svg_id']] = 'blue';
                }
            } else {
                // Not controlled by player (red)
                $colorData[$c['svg_id']] = 'red';
            }
        }
        echo json_encode(['status' => 'success', 'colors' => $colorData]);
        break;

    case 'recruit_local':
        if (!$countryId) {
            echo json_encode(['status' => 'error', 'message' => 'Missing country ID']);
            break;
        }
        
        // Ensure player owns the country
        $stmt = $pdo->prepare("SELECT player_id FROM countries WHERE id = ?");
        $stmt->execute([$countryId]);
        $owner = $stmt->fetchColumn();
        
        if ($owner != $playerId) {
            echo json_encode(['status' => 'error', 'message' => 'You do not own this country.']);
            break;
        }

        $result = recruitLocal($pdo, $countryId);
        echo json_encode($result);
        break;

    case 'recruit_diplomatic':
        if (!$countryId) {
            echo json_encode(['status' => 'error', 'message' => 'Missing country ID']);
            break;
        }
        $result = recruitDiplomatic($pdo, $playerId, $countryId);
        echo json_encode($result);
        break;
        
    case 'invade':
        $fromCountryId = $_GET['from_country_id'] ?? null;
        $targetCountryId = $_GET['target_country_id'] ?? null;
        
        if (!$fromCountryId || !$targetCountryId) {
             echo json_encode(['status' => 'error', 'message' => 'Missing parameters']);
             break;
        }

        $attacker = updateCountryResources($pdo, $fromCountryId);
        $defender = updateCountryResources($pdo, $targetCountryId);

        if (!$attacker || !$defender) {
            echo json_encode(['status' => 'error', 'message' => 'Invalid countries']);
            break;
        }

        if ($attacker['player_id'] != $playerId) {
            echo json_encode(['status' => 'error', 'message' => 'You must attack from a country you own.']);
            break;
        }
        if ($defender['player_id'] == $playerId) {
            echo json_encode(['status' => 'error', 'message' => 'You cannot attack yourself.']);
            break;
        }

        $attackerArmies = $attacker['armies'];
        $defenderArmies = $defender['armies'];
        
        $remainingArmies = abs($attackerArmies - $defenderArmies);
        
        $pdo->beginTransaction();
        try {
            if ($attackerArmies > $defenderArmies) {
                // Attacker wins
                $stmt = $pdo->prepare("UPDATE countries SET player_id = ?, armies = ? WHERE id = ?");
                $stmt->execute([$playerId, $remainingArmies, $targetCountryId]);
                $stmt = $pdo->prepare("UPDATE countries SET armies = 0 WHERE id = ?");
                $stmt->execute([$fromCountryId]);
                
                $message = "Victory! Your {$attackerArmies} armies crushed their {$defenderArmies}, conquering {$defender['name']}. You have {$remainingArmies} armies left.";
            } else {
                // Defender wins or ties
                $stmt = $pdo->prepare("UPDATE countries SET armies = ? WHERE id = ?");
                $stmt->execute([$remainingArmies, $targetCountryId]);
                $stmt = $pdo->prepare("UPDATE countries SET armies = 0 WHERE id = ?");
                $stmt->execute([$fromCountryId]);
                
                $message = "Defeat! Your {$attackerArmies} armies were crushed by their {$defenderArmies} at {$defender['name']}. They have {$remainingArmies} armies left.";
            }
            $pdo->commit();
            
            // Check loss condition
            require_once 'game_state.php';
            $stats = getPlayerState($pdo, $playerId);
            if ($stats['total_armies'] <= 0) {
                 echo json_encode(['status' => 'game_over', 'message' => $message . ' Your total armies have reached zero. You have lost the game.']);
                 break;
            }

            echo json_encode(['status' => 'success', 'message' => $message]);
        } catch (Exception $e) {
            $pdo->rollBack();
            echo json_encode(['status' => 'error', 'message' => 'Combat failed to resolve.']);
        }
        break;

    default:
        echo json_encode(['status' => 'error', 'message' => 'Invalid action']);
        break;
}
?>