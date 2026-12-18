-- ===================================================
-- SUDHARVA MARATHON 2027 - MySQL RELATIONAL SCHEMA
-- ===================================================

CREATE DATABASE IF NOT EXISTS `sudharva_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `sudharva_db`;

-- 1. Events Table
CREATE TABLE IF NOT EXISTS `gaming_event` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `title` VARCHAR(200) NOT NULL DEFAULT 'SUDHARVA MARATHON 2027',
    `description` LONGTEXT NULL,
    `start_date` DATETIME(6) NOT NULL,
    `end_date` DATETIME(6) NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Marathon Categories (5K, 10K, 21K)
CREATE TABLE IF NOT EXISTS `gaming_category` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(50) NOT NULL UNIQUE,
    `target_distance_km` DECIMAL(5,2) NOT NULL,
    `target_steps` INT UNSIGNED NOT NULL,
    `description` VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Participants Table
CREATE TABLE IF NOT EXISTS `gaming_participant` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `name` VARCHAR(120) NOT NULL,
    `bib_number` VARCHAR(20) NOT NULL UNIQUE,
    `email` VARCHAR(254) NOT NULL UNIQUE,
    `category_id` BIGINT NOT NULL,
    `avatar_color` VARCHAR(30) NOT NULL DEFAULT '#EC4899',
    `avatar_id` VARCHAR(50) NOT NULL DEFAULT 'runner_01',
    `avatar_seed` VARCHAR(100) NOT NULL DEFAULT '1',
    `appearance_configuration` JSON NOT NULL,
    `gender` VARCHAR(20) NOT NULL DEFAULT 'unspecified',
    `city` VARCHAR(100) NOT NULL DEFAULT 'Bengaluru',
    `bio` LONGTEXT NULL,
    `created_at` DATETIME(6) NOT NULL,
    `is_logged_in_user` TINYINT(1) NOT NULL DEFAULT 0,
    CONSTRAINT `fk_participant_category` FOREIGN KEY (`category_id`) REFERENCES `gaming_category` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX `idx_participant_category` ON `gaming_participant` (`category_id`);
CREATE INDEX `idx_participant_bib` ON `gaming_participant` (`bib_number`);

-- 4. Contributions (Payment intent & gateway status tracking)
CREATE TABLE IF NOT EXISTS `gaming_contribution` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `participant_id` BIGINT NOT NULL,
    `supporter_name` VARCHAR(120) NOT NULL,
    `supporter_message` LONGTEXT NULL,
    `amount` DECIMAL(12,2) NOT NULL,
    `amount_paise` BIGINT UNSIGNED NOT NULL DEFAULT 0,
    `refunded_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    `currency` VARCHAR(10) NOT NULL DEFAULT 'INR',
    `campaign_code` VARCHAR(50) NOT NULL DEFAULT 'SUDHARVA-2027',
    `contribution_type` VARCHAR(30) NOT NULL DEFAULT 'SUPPORTER',
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `transaction_id` VARCHAR(100) NOT NULL UNIQUE,
    `gateway_name` VARCHAR(30) NOT NULL DEFAULT 'RAZORPAY',
    `gateway_order_id` VARCHAR(120) NOT NULL DEFAULT '',
    `gateway_payment_id` VARCHAR(120) NOT NULL DEFAULT '',
    `created_at` DATETIME(6) NOT NULL,
    CONSTRAINT `fk_contribution_participant` FOREIGN KEY (`participant_id`) REFERENCES `gaming_participant` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX `idx_contribution_status` ON `gaming_contribution` (`status`, `contribution_type`);
CREATE INDEX `idx_contribution_gateway_order` ON `gaming_contribution` (`gateway_order_id`);

-- 5. Append-only Financial Contribution Ledger (Authoritative source for step calculation)
CREATE TABLE IF NOT EXISTS `gaming_contributionledgerentry` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `participant_id` BIGINT NOT NULL,
    `contribution_id` BIGINT NULL,
    `entry_type` VARCHAR(20) NOT NULL,
    `amount_paise` BIGINT NOT NULL,
    `idempotency_key` VARCHAR(160) NOT NULL UNIQUE,
    `gateway_event_id` VARCHAR(160) NOT NULL DEFAULT '',
    `note` LONGTEXT NULL,
    `created_at` DATETIME(6) NOT NULL,
    CONSTRAINT `fk_ledger_participant` FOREIGN KEY (`participant_id`) REFERENCES `gaming_participant` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_ledger_contribution` FOREIGN KEY (`contribution_id`) REFERENCES `gaming_contribution` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Signed Payment Webhook Idempotency Log
CREATE TABLE IF NOT EXISTS `gaming_paymentwebhookevent` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `event_id` VARCHAR(160) NOT NULL UNIQUE,
    `event_type` VARCHAR(80) NOT NULL,
    `gateway_order_id` VARCHAR(120) NOT NULL DEFAULT '',
    `gateway_payment_id` VARCHAR(120) NOT NULL DEFAULT '',
    `signature_valid` TINYINT(1) NOT NULL DEFAULT 0,
    `processed` TINYINT(1) NOT NULL DEFAULT 0,
    `payload` JSON NOT NULL,
    `received_at` DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX `idx_webhook_order` ON `gaming_paymentwebhookevent` (`gateway_order_id`);

-- 7. Step Progress Snapshot (Computed exclusively on backend using integer paise)
CREATE TABLE IF NOT EXISTS `gaming_stepprogress` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `participant_id` BIGINT NOT NULL UNIQUE,
    `eligible_net_contributions_paise` BIGINT NOT NULL DEFAULT 0,
    `remaining_paise` INT UNSIGNED NOT NULL DEFAULT 0,
    `total_eligible_contributions` DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    `steps_earned` INT UNSIGNED NOT NULL DEFAULT 0,
    `completion_percentage` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    `current_rank` INT UNSIGNED NOT NULL DEFAULT 1,
    `rank_change` INT NOT NULL DEFAULT 0,
    `last_updated` DATETIME(6) NOT NULL,
    CONSTRAINT `fk_stepprogress_participant` FOREIGN KEY (`participant_id`) REFERENCES `gaming_participant` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX `idx_steps_rank` ON `gaming_stepprogress` (`current_rank`, `steps_earned`);

-- 8. Achievements / Milestones (25%, 50%, 75%, 100%)
CREATE TABLE IF NOT EXISTS `gaming_achievement` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `code` VARCHAR(50) NOT NULL UNIQUE,
    `title` VARCHAR(120) NOT NULL,
    `description` LONGTEXT NOT NULL,
    `required_percentage` DECIMAL(5,2) NOT NULL DEFAULT 25.00,
    `icon_name` VARCHAR(50) NOT NULL DEFAULT 'medal',
    `badge_color` VARCHAR(50) NOT NULL DEFAULT 'purple'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 9. Participant Badges (Junction)
CREATE TABLE IF NOT EXISTS `gaming_participantbadge` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `participant_id` BIGINT NOT NULL,
    `achievement_id` BIGINT NOT NULL,
    `unlocked_at` DATETIME(6) NULL,
    `is_unlocked` TINYINT(1) NOT NULL DEFAULT 0,
    CONSTRAINT `fk_badge_participant` FOREIGN KEY (`participant_id`) REFERENCES `gaming_participant` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_badge_achievement` FOREIGN KEY (`achievement_id`) REFERENCES `gaming_achievement` (`id`) ON DELETE CASCADE,
    UNIQUE KEY `unique_participant_achievement` (`participant_id`, `achievement_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 10. Digital Completion Certificate
CREATE TABLE IF NOT EXISTS `gaming_certificate` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `participant_id` BIGINT NOT NULL UNIQUE,
    `certificate_code` VARCHAR(50) NOT NULL UNIQUE,
    `issue_date` DATE NOT NULL,
    `is_issued` TINYINT(1) NOT NULL DEFAULT 0,
    `download_url` VARCHAR(255) NOT NULL DEFAULT '',
    CONSTRAINT `fk_certificate_participant` FOREIGN KEY (`participant_id`) REFERENCES `gaming_participant` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 11. Physical Gift Tracker
CREATE TABLE IF NOT EXISTS `gaming_gifttracker` (
    `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
    `participant_id` BIGINT NOT NULL UNIQUE,
    `item_name` VARCHAR(120) NOT NULL DEFAULT 'Official Sudharva Finisher Kit & Medal',
    `tracking_number` VARCHAR(100) NOT NULL DEFAULT '',
    `courier_partner` VARCHAR(100) NOT NULL DEFAULT 'Blue Dart Logistics',
    `status` VARCHAR(30) NOT NULL DEFAULT 'PROCESSING',
    `shipping_address` LONGTEXT NULL,
    `estimated_delivery` DATE NULL,
    CONSTRAINT `fk_gifttracker_participant` FOREIGN KEY (`participant_id`) REFERENCES `gaming_participant` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
