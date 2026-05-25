var simplemaps_worldmap_mapdata={
  main_settings: {
    //General settings
    width: "responsive",
    background_color: "transparent",
    background_transparent: "yes",
    popups: "off", // We handle our own UI
    
    //State defaults
    state_description: "", 
    state_color: "red", // Default to enemy color
    state_hover_color: "#e74c3c", // Slightly lighter red for hover
    state_url: "", 
    border_size: 1.5,
    border_color: "#ffffff",
    all_states_inactive: "no",
    all_states_zoomable: "no",
    
    //Advanced settings
    div: "map",
    auto_load: "yes",
  },
  state_specific: {
    // A mapping of the IDs is useful so the map library knows the real names
    // We don't need color or URL here, as we manage that dynamically
    US: { name: "United States" },
    CA: { name: "Canada" },
    MX: { name: "Mexico" },
    BR: { name: "Brazil" },
    GB: { name: "United Kingdom" },
    FR: { name: "France" },
    DE: { name: "Germany" },
    CN: { name: "China" },
    RU: { name: "Russia" },
    IN: { name: "India" },
    AU: { name: "Australia" },
    JP: { name: "Japan" },
    ZA: { name: "South Africa" },
    EG: { name: "Egypt" },
    AR: { name: "Argentina" },
    IT: { name: "Italy" },
    ES: { name: "Spain" },
    KR: { name: "South Korea" },
    ID: { name: "Indonesia" },
    SA: { name: "Saudi Arabia" }
  }
};