--
-- Database: `kingdom_builder`
--

-- --------------------------------------------------------

--
-- Table structure for table `countries`
--

CREATE TABLE `countries` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `svg_id` varchar(10) NOT NULL COMMENT 'Corresponds to the ID in the mapdata.js file',
  `player_id` int(11) DEFAULT NULL COMMENT 'ID of the player who owns this country',
  `is_starting_country` tinyint(1) NOT NULL DEFAULT 0 COMMENT 'Flag to identify the player''s first country',

  -- Base Stats (used to calculate resource generation)
  `population` int(11) NOT NULL DEFAULT 1000,
  `size` int(11) NOT NULL DEFAULT 100,
  `development` int(11) NOT NULL DEFAULT 50 COMMENT 'Represents currency value, infrastructure, etc.',

  -- Current Resources
  `gold` int(11) NOT NULL DEFAULT 100,
  `funds` int(11) NOT NULL DEFAULT 50,
  `armies` int(11) NOT NULL DEFAULT 10,
  `diplomacy_points` int(11) NOT NULL DEFAULT 20,

  -- Timestamps for calculating generation and cooldowns
  `last_updated` timestamp NOT NULL DEFAULT current_timestamp() COMMENT 'Used to calculate offline resource generation',
  `last_local_recruit` timestamp NULL DEFAULT NULL COMMENT 'Player''s recruitment cooldown',
  `last_ai_recruit` timestamp NULL DEFAULT NULL COMMENT 'AI''s separate recruitment cooldown',

  PRIMARY KEY (`id`),
  UNIQUE KEY `svg_id` (`svg_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- --------------------------------------------------------

--
-- Table structure for table `wars`
--

CREATE TABLE `wars` (
  `country_id_1` int(11) NOT NULL,
  `country_id_2` int(11) NOT NULL,
  PRIMARY KEY (`country_id_1`,`country_id_2`),
  FOREIGN KEY (`country_id_1`) REFERENCES `countries`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`country_id_2`) REFERENCES `countries`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- --------------------------------------------------------

--
-- Dumping historical data for table `countries`
-- Data based roughly on 2023 estimates
-- Population in millions, Size in 10,000 sq km, Development 1-100 index
--

INSERT INTO `countries` (`name`, `svg_id`, `population`, `size`, `development`, `gold`, `funds`, `armies`, `diplomacy_points`) VALUES
('United States', 'US', 339, 983, 90, 5000, 2500, 500, 100),
('Canada', 'CA', 40, 998, 88, 1500, 750, 80, 50),
('Mexico', 'MX', 128, 196, 65, 1200, 600, 150, 30),
('Brazil', 'BR', 216, 851, 70, 2000, 1000, 200, 40),
('United Kingdom', 'GB', 67, 24, 89, 3000, 1500, 250, 80),
('France', 'FR', 64, 55, 88, 2800, 1400, 240, 75),
('Germany', 'DE', 83, 35, 92, 3200, 1600, 280, 85),
('China', 'CN', 1425, 959, 80, 8000, 4000, 1000, 60),
('Russia', 'RU', 144, 1709, 75, 4000, 2000, 800, 55),
('India', 'IN', 1428, 328, 65, 5000, 2500, 900, 45),
('Australia', 'AU', 26, 769, 87, 2500, 1250, 150, 70),
('Japan', 'JP', 123, 37, 91, 3500, 1750, 200, 65),
('South Africa', 'ZA', 60, 122, 60, 1000, 500, 100, 35),
('Egypt', 'EG', 112, 100, 55, 800, 400, 120, 25),
('Argentina', 'AR', 46, 278, 62, 900, 450, 90, 30),
('Italy', 'IT', 58, 30, 85, 2000, 1000, 180, 60),
('Spain', 'ES', 59, 50, 84, 1900, 950, 170, 60),
('South Korea', 'KR', 51, 10, 90, 2500, 1250, 220, 55),
('Indonesia', 'ID', 277, 190, 60, 1500, 750, 250, 40),
('Saudi Arabia', 'SA', 111, 214, 68, 1800, 900, 160, 45);

-- Reset player ownership before starting a new game
UPDATE `countries` SET `player_id` = NULL, `is_starting_country` = 0;

COMMIT;