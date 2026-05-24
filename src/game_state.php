<?php
require_once 'db.php';

function getAllCountriesState($pdo) {
    try {
        $stmt = $pdo->query("SELECT * FROM countries");
        return $stmt->fetchAll();
    } catch (Exception $e) {
        // Handle error (e.g. table doesn't exist yet)
        return [];
    }
}

function getPlayerState($pdo, $playerId) {
    try {
        // Calculate total resources for a player based on their countries
        $stmt = $pdo->prepare("
            SELECT 
                SUM(gold) as total_gold, 
                SUM(funds) as total_funds, 
                SUM(armies) as total_armies,
                SUM(diplomacy_points) as total_diplomacy,
                SUM(population) as total_population
            FROM countries 
            WHERE player_id = ?
        ");
        $stmt->execute([$playerId]);
        return $stmt->fetch();
    } catch (Exception $e) {
        return ['total_gold' => 0, 'total_funds' => 0, 'total_armies' => 0, 'total_diplomacy' => 0, 'total_population' => 0];
    }
}
?>