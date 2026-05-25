document.addEventListener('DOMContentLoaded', () => {
    // --- UI Elements ---
    const selectedCountryName = document.getElementById('selected-country-name');
    const countryInfo = document.getElementById('country-info');
    const btnLocalRecruit = document.getElementById('btn-buy-army-local');
    const btnDiplomaticRecruit = document.getElementById('btn-buy-army-diplomatic');
    const btnMoveArmy = document.getElementById('btn-move-army');
    const btnInvade = document.getElementById('btn-invade');
    const resourceBar = document.getElementById('resources');
    const instructionText = document.getElementById('instruction-text');
    const toastContainer = document.getElementById('toast-container');

    // --- Game State ---
    let selectedCountrySVG_ID = null;
    let hasStartedGame = false;
    let gameLoopInterval = null;
    let cooldownTimerInterval = null;
    // Flag to prevent multiple simultaneous action requests
    let isProcessingAction = false; 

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
        gameLoopInterval = setInterval(() => {
            if (!isProcessingAction) {
                fetchGlobalStats();
            }
        }, 5000);
    }

    function stopGameLoop() {
        clearInterval(gameLoopInterval);
        gameLoopInterval = null;
    }

    // --- Map Coloring ---
    function refreshMapColors() {
        return fetch('api.php?action=get_map_colors')
            .then(res => res.json())
            .then(response => {
                if (response.status === 'success') {
                    for (const svg_id in response.colors) {
                        if (simplemaps_worldmap_mapdata.state_specific[svg_id]) {
                            simplemaps_worldmap_mapdata.state_specific[svg_id].color = response.colors[svg_id];
                        }
                    }
                    simplemaps_worldmap.refresh();
                }
            });
    }

    // --- Data Fetching ---
    function fetchGlobalStats() {
        return fetch('api.php?action=get_state')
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
            return Promise.resolve(); 
        }

        return fetch(`api.php?action=get_state&country_id=${dbId}`)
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
                        btnLocalRecruit.style.display = 'block';
                        btnLocalRecruit.textContent = "Choose as Starting Country";
                        btnLocalRecruit.disabled = false;
                        btnDiplomaticRecruit.style.display = 'none';
                        btnMoveArmy.style.display = 'none';
                        btnInvade.style.display = 'none';
                    } else {
                        // Reset visibility
                        btnLocalRecruit.style.display = 'none';
                        btnDiplomaticRecruit.style.display = 'none';
                        btnMoveArmy.style.display = 'none';
                        btnInvade.style.display = 'none';

                        if (data.is_owned_by_player) {
                            // Player Owned Country
                            btnLocalRecruit.style.display = 'block';
                            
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
                            
                            if (data.is_starting_country) {
                                // Home Country: Only recruit allowed
                            } else {
                                // Conquered Territory: Recruit + Move Army allowed
                                btnMoveArmy.style.display = 'block';
                                const moveAmount = Math.floor(data.armies / 10);
                                if (moveAmount >= 1) {
                                    btnMoveArmy.disabled = false;
                                    btnMoveArmy.innerHTML = `Move Army<br><small>Send ${moveAmount} armies to Home Country</small>`;
                                } else {
                                    btnMoveArmy.disabled = true;
                                    btnMoveArmy.textContent = "Move Army (Need at least 10)";
                                }
                            }
                            
                        } else {
                            // Enemy Country
                            btnDiplomaticRecruit.style.display = 'block';
                            btnInvade.style.display = 'block';
                            
                            btnDiplomaticRecruit.disabled = false;
                            btnDiplomaticRecruit.innerHTML = `Recruit (Diplomacy)<br><small>Bribe 20 Armies (Cost: 50 Dip.)</small>`;
                            
                            btnInvade.disabled = false;
                            btnInvade.innerHTML = `Invade<br><small>Attack their ${data.armies} armies</small>`;
                        }
                    }
                }
            });
    }

    function startCooldownTimer(secondsLeft) {
        stopCooldownTimer();
        btnLocalRecruit.disabled = true;
        
        let timeLeft = secondsLeft;
        
        function updateBtnText() {
            if (timeLeft <= 0) {
                stopCooldownTimer();
                btnLocalRecruit.disabled = false;
                btnLocalRecruit.textContent = "Recruit (Local) - Ready!";
                if (selectedCountrySVG_ID) fetchCountryInfo(selectedCountrySVG_ID);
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
            if (simplemaps_worldmap_mapdata.state_specific[id]) {
                simplemaps_worldmap_mapdata.state_specific[id].color = 'green';
                simplemaps_worldmap.refresh();
            }
        });

        const countryName = simplemaps_worldmap_mapdata.state_specific[id] ? simplemaps_worldmap_mapdata.state_specific[id].name : id;
        selectedCountryName.textContent = `Country: ${countryName} (${id})`;
        countryInfo.style.display = 'block';
        
        fetchCountryInfo(id);
    };

    simplemaps_worldmap.hooks.unclick_state = function(id) {
        refreshMapColors();
    };

    // --- Action Button Listeners ---
    btnLocalRecruit.addEventListener('click', () => {
        if (!selectedCountrySVG_ID || isProcessingAction) return;
        isProcessingAction = true;
        const dbId = getDbIdFromSvgId(selectedCountrySVG_ID);

        if (!hasStartedGame) {
            fetch(`api.php?action=start_game&country_id=${dbId}`)
                .then(res => res.json())
                .then(response => {
                    if(response.status === 'success') {
                        showToast("Your reign has begun!", "success");
                        // Wait for global stats, then country info, then release lock
                        return fetchGlobalStats()
                            .then(() => fetchCountryInfo(selectedCountrySVG_ID))
                            .then(() => { isProcessingAction = false; });
                    } else {
                        showToast(response.message, "error");
                        isProcessingAction = false;
                    }
                })
                .catch(() => { isProcessingAction = false; });
        } else {
            fetch(`api.php?action=recruit_local&country_id=${dbId}`)
                .then(res => res.json())
                .then(handleActionResponse)
                .catch(() => { isProcessingAction = false; });
        }
    });

    btnDiplomaticRecruit.addEventListener('click', () => {
        if (!selectedCountrySVG_ID || isProcessingAction) return;
        isProcessingAction = true;
        const dbId = getDbIdFromSvgId(selectedCountrySVG_ID);
        fetch(`api.php?action=recruit_diplomatic&country_id=${dbId}`)
            .then(res => res.json())
            .then(handleActionResponse)
            .catch(() => { isProcessingAction = false; });
    });
    
    btnMoveArmy.addEventListener('click', () => {
        if (!selectedCountrySVG_ID || isProcessingAction) return;
        isProcessingAction = true;
        const dbId = getDbIdFromSvgId(selectedCountrySVG_ID);
        fetch(`api.php?action=move_army&from_country_id=${dbId}`)
            .then(res => res.json())
            .then(handleActionResponse)
            .catch(() => { isProcessingAction = false; });
    });

    btnInvade.addEventListener('click', () => {
        if (!selectedCountrySVG_ID || isProcessingAction) return;
        isProcessingAction = true;
        const targetId = getDbIdFromSvgId(selectedCountrySVG_ID);
        
        // Target ID is all we need now, backend figures out home country
        fetch(`api.php?action=invade&target_country_id=${targetId}`)
            .then(res => res.json())
            .then(handleActionResponse)
            .catch(() => { isProcessingAction = false; });
    });

    // --- Helper Functions ---
    function handleActionResponse(response) {
        if (response.status === 'game_over') {
            handleGameOver(response.message);
        } else {
            const type = response.status === 'success' ? 'success' : 'error';
            showToast(response.message, type);
            if (response.status === 'success') {
                // Chain fetches and release lock when entirely done
                fetchGlobalStats().then(() => {
                    let promiseChain = Promise.resolve();
                    if (selectedCountrySVG_ID) {
                        promiseChain = promiseChain.then(() => fetchCountryInfo(selectedCountrySVG_ID));
                    }
                    return promiseChain.then(() => refreshMapColors());
                }).then(() => {
                    isProcessingAction = false;
                }).catch(() => {
                    isProcessingAction = false;
                });
            } else {
                isProcessingAction = false;
            }
        }
    }
    
    function handleGameOver(message) {
        showToast(message, "error");
        stopGameLoop();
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
    fetchGlobalStats()
        .then(() => refreshMapColors());
});