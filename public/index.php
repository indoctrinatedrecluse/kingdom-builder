<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Kingdom Builder</title>
    <link rel="stylesheet" href="assets/css/style.css">
    
    <!-- SimpleMaps scripts -->
    <script src="assets/worldmap/mapdata.js"></script>
    <script src="assets/worldmap/worldmap.js"></script>
</head>
<body>
    <div id="game-container">
        <header>
            <h1>Kingdom Builder</h1>
            <div id="resources" style="display: none;">
                <span class="resource-item" title="Gold"><img src="assets/icons/gold-stack.svg" alt="Gold" class="resource-icon"> <span id="res-gold">0</span></span>
                <span class="resource-item" title="Funds"><img src="assets/icons/food-truck.svg" alt="Funds" class="resource-icon"> <span id="res-funds">0</span></span>
                <span class="resource-item" title="Armies"><img src="assets/icons/rally-the-troops.svg" alt="Armies" class="resource-icon"> <span id="res-armies">0</span></span>
                <!-- Diplomacy added to global resources header -->
                <span class="resource-item" title="Diplomacy Points"><img src="assets/icons/food-truck.svg" alt="Diplomacy" class="resource-icon"> <span id="res-diplomacy">0</span></span>
            </div>
        </header>

        <div id="instructions-banner" class="banner">
            <strong>Welcome to Kingdom Builder!</strong>
            <span id="instruction-text">Please click on a country on the map to claim it as your starting empire.</span>
        </div>
        
        <main>
            <!-- Map Container -->
            <div id="map-container">
                <!-- SimpleMaps will inject the SVG map into this div -->
                <div id="map"></div>
            </div>
            
            <div id="action-panel">
                <h2>Country Action</h2>
                <p id="selected-country-name">Select a country</p>
                <div id="country-info" style="display: none;">
                    <p>Owner: <strong id="info-owner">None</strong></p>
                    <p class="resource-item" title="Gold"><img src="assets/icons/gold-stack.svg" alt="Gold" class="resource-icon"> <strong id="info-gold">0</strong></p>
                    <p class="resource-item" title="Funds"><img src="assets/icons/food-truck.svg" alt="Funds" class="resource-icon"> <strong id="info-funds">0</strong></p>
                    <p class="resource-item" title="Armies"><img src="assets/icons/rally-the-troops.svg" alt="Armies" class="resource-icon"> <strong id="info-armies">0</strong></p>
                    <p class="resource-item" title="Diplomacy Points"><img src="assets/icons/food-truck.svg" alt="Diplomacy" class="resource-icon"> <strong id="info-diplomacy">0</strong></p>
                    
                    <div class="actions">
                        <button id="btn-buy-army-local" title="Spend Funds and Gold. Cooldown: 3m">Recruit (Local)</button>
                        <button id="btn-buy-army-diplomatic" title="Spend Diplomacy. Recruit from foreign lands.">Recruit (Diplomacy)</button>
                        <button id="btn-move-army" title="Move 10% of armies to your home country.">Move Army</button>
                        <button id="btn-invade">Invade</button>
                    </div>
                </div>
            </div>
        </main>
    </div>

    <!-- Toast Notification Container -->
    <div id="toast-container"></div>

    <script src="assets/js/game.js"></script>
</body>
</html>