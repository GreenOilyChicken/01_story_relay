CREATE TABLE `email_codes` (
	`email` varchar(128) NOT NULL,
	`code_hash` varchar(64) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`attempts` int NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `email_codes_email` PRIMARY KEY(`email`)
);
--> statement-breakpoint
CREATE TABLE `invite_codes` (
	`code` varchar(32) NOT NULL,
	`created_by` bigint NOT NULL,
	`room_id` bigint,
	`used_count` int NOT NULL DEFAULT 0,
	`max_uses` int NOT NULL DEFAULT 5,
	`expires_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `invite_codes_code` PRIMARY KEY(`code`)
);
--> statement-breakpoint
CREATE TABLE `likes` (
	`user_id` bigint NOT NULL,
	`sentence_id` bigint NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `likes_user_id_sentence_id_pk` PRIMARY KEY(`user_id`,`sentence_id`)
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`slug` varchar(32) NOT NULL,
	`title` varchar(64) NOT NULL,
	`owner_id` bigint NOT NULL,
	`is_private` tinyint NOT NULL DEFAULT 0,
	`target_words` int NOT NULL DEFAULT 300,
	`status` tinyint NOT NULL DEFAULT 0,
	`lock_holder` bigint,
	`lock_token` char(36),
	`lock_expires` datetime(3),
	`cooldown_until` datetime(3),
	`sentence_count` int NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `rooms_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_slug` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `sentences` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`room_id` bigint NOT NULL,
	`seq` int NOT NULL,
	`content` varchar(32) NOT NULL,
	`user_id` bigint NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `sentences_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_room_seq` UNIQUE(`room_id`,`seq`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`provider` varchar(16) NOT NULL,
	`login` varchar(64) NOT NULL,
	`email` varchar(128),
	`avatar_url` varchar(512),
	`status` tinyint NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `uk_provider_login` UNIQUE(`provider`,`login`)
);
--> statement-breakpoint
CREATE INDEX `idx_created_by` ON `invite_codes` (`created_by`);--> statement-breakpoint
CREATE INDEX `idx_status_created` ON `rooms` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_room_created` ON `sentences` (`room_id`,`created_at`);