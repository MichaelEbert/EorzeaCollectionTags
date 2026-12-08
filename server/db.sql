
CREATE DATABASE eorzeatags;
USE eorzeatags;

CREATE TABLE tags(
	`id` int PRIMARY KEY AUTO_INCREMENT,
	`name` NVARCHAR(128) NOT NULL UNIQUE,
	`desc` NVARCHAR(512) NOT NULL,
	`category` int NOT NULL -- tags in same category are grouped together with OR during searches.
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
	updatedBy int NOT NULL,
	PRIMARY KEY (gearId, tag),
	FOREIGN KEY (gearId) REFERENCES gear(id),
	FOREIGN KEY (tag) REFERENCES tags(id),
	FOREIGN KEY (updatedBy) REFERENCES users(id)
);

CREATE TABLE users(
	id int PRIMARY KEY AUTO_INCREMENT,
	name NVARCHAR(32) NULL,
	apiKey binary(32) NOT NULL
);

CREATE VIEW gearview AS 
SELECT g.gearset, g.slot, t.name as tag, gt.weight, COALESCE(u.name, u.id) AS updatedBy 
FROM gearTags AS gt
INNER JOIN tags AS t ON gt.tag = t.id
INNER JOIN gear AS g on gt.gearId = g.id
INNER JOIN users AS u on gt.updatedBy = u.id;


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

