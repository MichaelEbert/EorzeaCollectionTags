
CREATE DATABASE eorzeatags;
USE eorzeatags;
-- these have not been vetted for accuracy. they are only what I remeber writing a week
-- ago when I created the tables.
CREATE TABLE tags(
	"id" int PRIMARY KEY AUTO_INCREMENT,
	"name" NVARCHAR(128) NOT NULL UNIQUE,
	"desc" NVARCHAR(512) NOT NULL
);

-- could probably use a foreign key...
CREATE TABLE gear (
	`id` int PRIMARY KEY AUTO_INCREMENT,
    `gearset` NVARCHAR(128) NOT NULL,
	`slot` NVARCHAR(64) NOT NULL -- should probably be FK
);

CREATE TABLE gearTags(
	gearId int NOT NULL,
	tag int NOT NULL,
	weight float NOT NULL,
	PRIMARY KEY (gearId, tag),
	FOREIGN KEY (gearId) REFERENCES gear(id),
	FOREIGN KEY (tag) REFERENCES tags(id)
);

CREATE TABLE users(
	id int PRIMARY KEY AUTO_INCREMENT,
	apiKey binary(32) NOT NULL
);


--create role that has access to urls and saves, and can write to ips, but not read ips. (TODO: ips table)
CREATE ROLE eorzeaRW;
GO;
GRANT INSERT, SELECT, UPDATE, DELETE ON eorzeatags.`tags` TO eorzeaRW;
GRANT INSERT, SELECT, UPDATE, DELETE ON `gear` TO eorzeaRW;
GRANT INSERT, SELECT, UPDATE, DELETE ON `gearTags` TO eorzeaRW;
GRANT INSERT, SELECT, UPDATE, DELETE ON `users` TO eorzeaRW;

--CREATE USER eorzeabot identifed by 'pwpwpw'
grant eorzeaRW to eorzeabot;
set default role eorzeaRW for eorzeabot;

