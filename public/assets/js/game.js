document.addEventListener('DOMContentLoaded', () => {
    // --- UI Elements ---
    const selectedCountryName = document.getElementById('selected-country-name');
    const countryInfo = document.getElementById('country-info');
    const btnLocalRecruit = document.getElementById('btn-buy-army-local');
    const btnDiplomaticRecruit = document.getElementById('btn-buy-army-diplomatic');
    const btnInvade = document.getElementById('btn-invade');
    const resourceBar = document.getElementById('resources');
    const instructionText = document.getElementById('instruction-text');
    const toastContainer = document.getElementById('toast-container');

    // --- Game State ---
    let selectedCountrySVG_ID = null;
    let playerOwnedCountrySVG_ID = null;
    let playerOwnedCountryArmies = 0;
    let hasStartedGame = false;
    let gameLoopInterval = null;
    let cooldownTimerInterval = null;

    // --- UI Functions ---
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('show');
        }, 100);

        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    }

    // --- Game Loop ---
    function startGameLoop() {
        if (gameLoopInterval) return;
        gameLoopInterval = setInterval(fetchGlobalStats, 5000);
    }

    function stopGameLoop() {
        clearInterval(gameLoopInterval);
        gameLoopInterval = null;
    }

    // --- Map Coloring ---
    function refreshMapColors() {
        return fetch('../src/actions.php?action=get_map_colors')
            .then(res => res.json())
            .then(response => {
                if (response.status === 'success') {
                    for (const svg_id in response.colors) {
                        if (simplemaps_worldmap.map_data.state_specific[svg_id]) {
                            simplemaps_worldmap.map_data.state_specific[svg_id].color = response.colors[svg_id];
                        }
                    }
                    simplemaps_worldmap.refresh();
                }
            });
    }

    // --- Data Fetching ---
    function fetchGlobalStats() {
        fetch('../src/actions.php?action=get_state')
            .then(res => res.json())
            .then(response => {
                if (response.status === 'game_over') {
                    handleGameOver(response.message);
                    return;
                }

                if (response.status === 'success') {
                    if (response.data && response.data.total_population > 0) {
                        if (!hasStartedGame) {
                            hasStartedGame = true;
                            startGameLoop();
                            refreshMapColors();
                        }
                        resourceBar.style.display = 'flex';
                        instructionText.textContent = "Build your armies using Funds and Gold (local) or Diplomacy (foreign). Invade neighbors to expand your empire!";
                        
                        document.getElementById('res-gold').textContent = response.data.total_gold;
                        document.getElementById('res-funds').textContent = response.data.total_funds;
                        document.getElementById('res-armies').textContent = response.data.total_armies;
                        document.getElementById('res-diplomacy').textContent = response.data.total_diplomacy;

                        if (response.ai_event) {
                            showToast(response.ai_event, 'warning');
                            refreshMapColors(); 
                        }
                        
                        // If we are looking at our own country, we might need to refresh it to keep the "Invade" preview accurate
                        if (selectedCountrySVG_ID && playerOwnedCountrySVG_ID && selectedCountrySVG_ID !== playerOwnedCountrySVG_ID) {
                           // This is a bit complex, skip for now to avoid too many requests. 
                           // The user can re-click to get the freshest data.
                        }

                    } else {
                        hasStartedGame = false;
                        resourceBar.style.display = 'none';
                        stopGameLoop();
                    }
                }
            });
    }

    function fetchCountryInfo(svg_id) {
        const dbId = getDbIdFromSvgId(svg_id);
        if (dbId === -1) {
            showToast("This country is not yet implemented in the database prototype.", "error");
            return;
        }

        fetch(`../src/actions.php?action=get_state&country_id=${dbId}`)
            .then(res => res.json())
            .then(response => {
                if (response.status === 'success') {
                    const data = response.data;
                    document.getElementById('info-owner').textContent = data.owner;
                    document.getElementById('info-gold').textContent = data.gold;
                    document.getElementById('info-funds').textContent = data.funds;
                    document.getElementById('info-armies').textContent = data.armies;
                    document.getElementById('info-diplomacy').textContent = data.diplomacy;

                    if (!hasStartedGame) {
                        btnLocalRecruit.textContent = "Choose as Starting Country";
                        btnLocalRecruit.disabled = false;
                        btnDiplomaticRecruit.style.display = 'none';
                        btnInvade.style.display = 'none';
                    } else {
                        // --- UI Logic based on Data ---
                        btnDiplomaticRecruit.style.display = 'block';
                        btnInvade.style.display = 'block';

                        if (data.is_owned_by_player) {
                            playerOwnedCountrySVG_ID = svg_id;
                            playerOwnedCountryArmies = data.armies;
                            
                            // Local Recruit Logic
                            if (data.cooldown_remaining > 0) {
                                startCooldownTimer(data.cooldown_remaining);
                            } else {
                                stopCooldownTimer();
                                btnLocalRecruit.disabled = false;
                                if (data.recruit_preview) {
                                    btnLocalRecruit.innerHTML = `Recruit (Local)<br><small>+${data.recruit_preview.armies_gained} Armies (Cost: ${data.recruit_preview.funds_cost} Funds, ${data.recruit_preview.gold_cost} Gold)</small>`;
                                } else {
                                    btnLocalRecruit.textContent = "Recruit (Local)";
                                }
                            }
                            
                            btnDiplomaticRecruit.disabled = true;
                            btnDiplomaticRecruit.textContent = "Recruit (Diplomacy)";
                            
                            btnInvade.disabled = true;
                            btnInvade.textContent = "Invade";
                            
                        } else {
                            // Enemy Country
                            btnLocalRecruit.disabled = true;
                            btnLocalRecruit.textContent = "Recruit (Local)";
                            
                            btnDiplomaticRecruit.disabled = false;
                            btnDiplomaticRecruit.innerHTML = `Recruit (Diplomacy)<br><small>Bribe 20 Armies (Cost: 50 Dip.)</small>`;
                            
                            btnInvade.disabled = false;
                            if (playerOwnedCountrySVG_ID) {
                                btnInvade.innerHTML = `Invade<br><small>Your ${playerOwnedCountryArmies} vs Their ${data.armies}</small>`;
                            } else {
                                btnInvade.textContent = "Invade (Select your country first)";
                            }
                        }
                    }
                }
            });
    }

    function startCooldownTimer(secondsLeft) {
        stopCooldownTimer(); // Clear any existing
        btnLocalRecruit.disabled = true;
        
        let timeLeft = secondsLeft;
        
        function updateBtnText() {
            if (timeLeft <= 0) {
                stopCooldownTimer();
                // We need to re-fetch to get the new preview, but for now just enable it
                btnLocalRecruit.disabled = false;
                btnLocalRecruit.textContent = "Recruit (Local) - Ready!";
                if (selectedCountrySVG_ID) fetchCountryInfo(selectedCountrySVG_ID); // Trigger refresh
                return;
            }
            btnLocalRecruit.textContent = `On Cooldown (${timeLeft}s)`;
            timeLeft--;
        }
        
        updateBtnText();
        cooldownTimerInterval = setInterval(updateBtnText, 1000);
    }
    
    function stopCooldownTimer() {
        if (cooldownTimerInterval) {
            clearInterval(cooldownTimerInterval);
            cooldownTimerInterval = null;
        }
    }


    // --- Map Interaction ---
    simplemaps_worldmap.hooks.click_state = function(id) {
        selectedCountrySVG_ID = id;
        
        refreshMapColors().then(() => {
            if (simplemaps_worldmap.map_data.state_specific[id]) {
                simplemaps_worldmap.map_data.state_specific[id].color = 'green';
                simplemaps_worldmap.refresh();
            }
        });

        const countryName = simplemaps_worldmap.map_data.state_specific[id] ? simplemaps_worldmap.map_data.state_specific[id].name : id;
        selectedCountryName.textContent = `Country: ${countryName} (${id})`;
        countryInfo.style.display = 'block';
        
        fetchCountryInfo(id);
    };

    simplemaps_worldmap.hooks.unclick_state = function(id) {
        refreshMapColors();
    };

    // --- Action Button Listeners ---
    btnLocalRecruit.addEventListener('click', () => {
        if (!selectedCountrySVG_ID) return;
        const dbId = getDbIdFromSvgId(selectedCountrySVG_ID);

        if (!hasStartedGame) {
            fetch(`../src/actions.php?action=start_game&country_id=${dbId}`)
                .then(res => res.json())
                .then(response => {
                    if(response.status === 'success') {
                        showToast("Your reign has begun!", "success");
                        fetchGlobalStats(); 
                        fetchCountryInfo(selectedCountrySVG_ID);
                    } else {
                        showToast(response.message, "error");
                    }
                });
        } else {
            fetch(`../src/actions.php?action=recruit_local&country_id=${dbId}`)
                .then(res => res.json())
                .then(handleActionResponse);
        }
    });

    btnDiplomaticRecruit.addEventListener('click', () => {
        if (!selectedCountrySVG_ID) return;
        const dbId = getDbIdFromSvgId(selectedCountrySVG_ID);
        fetch(`../src/actions.php?action=recruit_diplomatic&country_id=${dbId}`)
            .then(res => res.json())
            .then(handleActionResponse);
    });

    btnInvade.addEventListener('click', () => {
        if (!selectedCountrySVG_ID || !playerOwnedCountrySVG_ID) {
            showToast("You must select a country you own to attack from, and a different country to attack.", "error");
            return;
        }
        const fromId = getDbIdFromSvgId(playerOwnedCountrySVG_ID);
        const targetId = getDbIdFromSvgId(selectedCountrySVG_ID);
        
        fetch(`../src/actions.php?action=invade&from_country_id=${fromId}&target_country_id=${targetId}`)
            .then(res => res.json())
            .then(handleActionResponse);
    });

    // --- Helper Functions ---
    function handleActionResponse(response) {
        if (response.status === 'game_over') {
            handleGameOver(response.message);
        } else {
            const type = response.status === 'success' ? 'success' : 'error';
            showToast(response.message, type);
            if (response.status === 'success') {
                if (selectedCountrySVG_ID) {
                    fetchCountryInfo(selectedCountrySVG_ID);
                }
                fetchGlobalStats();
                refreshMapColors();
            }
        }
    }
    
    function handleGameOver(message) {
        showToast(message, "error");
        stopGameLoop();
        // Add a delay before reloading to allow the player to read the final message
        setTimeout(() => {
            location.reload();
        }, 5000);
    }

    function getDbIdFromSvgId(svg_id) {
        const mapping = {
            'US': 1, 'CA': 2, 'MX': 3, 'BR': 4, 'GB': 5, 'FR': 6, 'DE': 7, 'CN': 8, 'RU': 9, 'IN': 10, 'AU': 11,
            'JP': 12, 'ZA': 13, 'EG': 14, 'AR': 15, 'IT': 16, 'ES': 17, 'KR': 18, 'ID': 19, 'SA': 20
        };
        return mapping[svg_id] || -1; 
    }

    // --- Initial Game Load ---
    fetchGlobalStats();
    refreshMapColors();
});