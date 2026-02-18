-- MySQL dump 10.13  Distrib 8.4.8, for Linux (x86_64)
--
-- Host: localhost    Database: goodholding
-- ------------------------------------------------------
-- Server version	8.4.8

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `achievements`
--

DROP TABLE IF EXISTS `achievements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `achievements` (
  `id` int NOT NULL AUTO_INCREMENT,
  `key_name` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text,
  `condition_type` varchar(50) NOT NULL,
  `condition_value` float NOT NULL,
  `reward_euros_cents` bigint DEFAULT '0',
  `reward_skill` float DEFAULT '0',
  `reward_reputation` float DEFAULT '0',
  `reward_tickets` int DEFAULT '0',
  `reward_talent_points` int DEFAULT '0',
  `sort_order` int DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `key_name` (`key_name`)
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `achievements`
--

LOCK TABLES `achievements` WRITE;
/*!40000 ALTER TABLE `achievements` DISABLE KEYS */;
INSERT INTO `achievements` VALUES (1,'employees_1','Premier Employé','1 employé','employee_count',1,500000,0,0,0,0,1),(2,'employees_5','Equipe de 5','5 employés','employee_count',5,500000,0,0,0,0,2),(3,'production_5','Production 1000 €/h','Production 1000 €/h','production_per_sec',0.277778,500000,0,0,0,0,3),(4,'production_2000','Production 2000 €/h','Production 2000 €/h','production_per_sec',0.555556,500000,1000,0,0,1,4),(5,'first_project','Premier Projet','Lancer un projet','project_started',1,500000,0,0,0,0,5),(6,'join_holding','Holding','Rejoindre une holding','holding_joined',1,500000,2000,0,0,0,6),(7,'buy_talent','Première spécialisation','Acheter une spécialisation','talent_bought',1,0,0,0,2,0,7),(8,'employees_20','Equipe de 20','20 employés','employee_count',20,1000000,2000,20,0,0,8),(9,'hire_marketing','Embaucher un Responsable Marketing','Avoir au moins 1 Responsable Marketing','employee_marketing',1,0,0,30,0,0,9),(10,'employees_50','Equipe de 50','50 employés','employee_count',50,2000000,5000,0,0,0,10),(11,'skill_prod_500','Production 500 comp./h','Production 500 comp./h','skill_production_per_sec',0.138889,500000,1000,0,0,0,11),(12,'production_10000','Production 10 000 €/h','Production 10 000 €/h','production_per_sec',2.77778,2500000,5000,0,0,1,12),(13,'skill_prod_2000','Production 2000 comp./h','Production 2000 comp./h','skill_production_per_sec',0.555556,500000,2000,0,0,1,13),(14,'production_500','Production 50 000 €/h','Production 50 000 €/h','production_per_sec',13.8889,15000000,10000,1000,0,0,14),(15,'wheel_10_spins','10 Spins','10 spins roue','wheel_spins',10,0,0,0,5,0,15),(16,'skill_prod_5000','Production 5000 comp./h','Production 5000 comp./h','skill_production_per_sec',1.38889,2000000,5000,0,0,0,16),(17,'production_100000','Production 100 000 €/h','Production 100 000 €/h','production_per_sec',27.7778,25000000,25000,0,0,1,17);
/*!40000 ALTER TABLE `achievements` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `chat_messages`
--

DROP TABLE IF EXISTS `chat_messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_messages` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `message` varchar(500) NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  KEY `idx_chat_created` (`created_at` DESC),
  CONSTRAINT `chat_messages_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `chat_messages`
--

LOCK TABLES `chat_messages` WRITE;
/*!40000 ALTER TABLE `chat_messages` DISABLE KEYS */;
/*!40000 ALTER TABLE `chat_messages` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `companies`
--

DROP TABLE IF EXISTS `companies`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `companies` (
  `user_id` int NOT NULL,
  `euros_cents` bigint NOT NULL DEFAULT '0',
  `skill_points` bigint NOT NULL DEFAULT '0',
  `reputation_points` bigint NOT NULL DEFAULT '0',
  `talent_points` int DEFAULT '0',
  `last_tick_at_ms` bigint DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `tickets` int DEFAULT '0',
  `last_ticket_at_ms` bigint DEFAULT NULL,
  `last_daily_reward_ms` bigint DEFAULT NULL,
  `total_spins` int DEFAULT '0',
  `total_euros_spent_cents` bigint DEFAULT '0',
  `total_skill_spent` bigint DEFAULT '0',
  `small_offices` int NOT NULL DEFAULT '0',
  `medium_offices` int NOT NULL DEFAULT '0',
  `large_offices` int NOT NULL DEFAULT '0',
  `reputation_accumulator` double DEFAULT '0',
  `last_ticket_regen_at_ms` bigint DEFAULT NULL,
  `talent_reset_count` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`user_id`),
  KEY `idx_companies_user_id` (`user_id`),
  CONSTRAINT `companies_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `companies`
--

LOCK TABLES `companies` WRITE;
/*!40000 ALTER TABLE `companies` DISABLE KEYS */;
/*!40000 ALTER TABLE `companies` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `company_achievements`
--

DROP TABLE IF EXISTS `company_achievements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `company_achievements` (
  `user_id` int NOT NULL,
  `achievement_id` int NOT NULL,
  PRIMARY KEY (`user_id`,`achievement_id`),
  KEY `achievement_id` (`achievement_id`),
  CONSTRAINT `company_achievements_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `companies` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `company_achievements_ibfk_2` FOREIGN KEY (`achievement_id`) REFERENCES `achievements` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `company_achievements`
--

LOCK TABLES `company_achievements` WRITE;
/*!40000 ALTER TABLE `company_achievements` DISABLE KEYS */;
/*!40000 ALTER TABLE `company_achievements` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `company_employees`
--

DROP TABLE IF EXISTS `company_employees`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `company_employees` (
  `user_id` int NOT NULL,
  `employee_type_id` int NOT NULL,
  `qty` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`user_id`,`employee_type_id`),
  KEY `employee_type_id` (`employee_type_id`),
  CONSTRAINT `company_employees_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `companies` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `company_employees_ibfk_2` FOREIGN KEY (`employee_type_id`) REFERENCES `employee_types` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `company_employees`
--

LOCK TABLES `company_employees` WRITE;
/*!40000 ALTER TABLE `company_employees` DISABLE KEYS */;
/*!40000 ALTER TABLE `company_employees` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `company_milestones`
--

DROP TABLE IF EXISTS `company_milestones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `company_milestones` (
  `user_id` int NOT NULL,
  `milestone_id` int NOT NULL,
  PRIMARY KEY (`user_id`,`milestone_id`),
  KEY `milestone_id` (`milestone_id`),
  CONSTRAINT `company_milestones_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `companies` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `company_milestones_ibfk_2` FOREIGN KEY (`milestone_id`) REFERENCES `talent_milestones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `company_milestones`
--

LOCK TABLES `company_milestones` WRITE;
/*!40000 ALTER TABLE `company_milestones` DISABLE KEYS */;
/*!40000 ALTER TABLE `company_milestones` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `company_projects`
--

DROP TABLE IF EXISTS `company_projects`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `company_projects` (
  `user_id` int NOT NULL,
  `project_id` int NOT NULL,
  `level` int NOT NULL DEFAULT '1',
  `started_at_ms` bigint DEFAULT NULL,
  `completed` tinyint(1) DEFAULT '0',
  PRIMARY KEY (`user_id`,`project_id`),
  KEY `project_id` (`project_id`),
  KEY `idx_company_projects_user` (`user_id`),
  CONSTRAINT `company_projects_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `companies` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `company_projects_ibfk_2` FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `company_projects`
--

LOCK TABLES `company_projects` WRITE;
/*!40000 ALTER TABLE `company_projects` DISABLE KEYS */;
/*!40000 ALTER TABLE `company_projects` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `company_talent_nodes`
--

DROP TABLE IF EXISTS `company_talent_nodes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `company_talent_nodes` (
  `user_id` int NOT NULL,
  `talent_id` int NOT NULL,
  PRIMARY KEY (`user_id`,`talent_id`),
  KEY `talent_id` (`talent_id`),
  CONSTRAINT `company_talent_nodes_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `companies` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `company_talent_nodes_ibfk_2` FOREIGN KEY (`talent_id`) REFERENCES `talent_nodes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `company_talent_nodes`
--

LOCK TABLES `company_talent_nodes` WRITE;
/*!40000 ALTER TABLE `company_talent_nodes` DISABLE KEYS */;
/*!40000 ALTER TABLE `company_talent_nodes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `company_talents`
--

DROP TABLE IF EXISTS `company_talents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `company_talents` (
  `user_id` int NOT NULL,
  `talent_id` int NOT NULL,
  PRIMARY KEY (`user_id`,`talent_id`),
  KEY `talent_id` (`talent_id`),
  CONSTRAINT `company_talents_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `companies` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `company_talents_ibfk_2` FOREIGN KEY (`talent_id`) REFERENCES `talents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `company_talents`
--

LOCK TABLES `company_talents` WRITE;
/*!40000 ALTER TABLE `company_talents` DISABLE KEYS */;
/*!40000 ALTER TABLE `company_talents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `company_ticket_milestones`
--

DROP TABLE IF EXISTS `company_ticket_milestones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `company_ticket_milestones` (
  `user_id` int NOT NULL,
  `milestone_id` int NOT NULL,
  PRIMARY KEY (`user_id`,`milestone_id`),
  KEY `milestone_id` (`milestone_id`),
  CONSTRAINT `company_ticket_milestones_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `companies` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `company_ticket_milestones_ibfk_2` FOREIGN KEY (`milestone_id`) REFERENCES `ticket_milestones` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `company_ticket_milestones`
--

LOCK TABLES `company_ticket_milestones` WRITE;
/*!40000 ALTER TABLE `company_ticket_milestones` DISABLE KEYS */;
/*!40000 ALTER TABLE `company_ticket_milestones` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `employee_types`
--

DROP TABLE IF EXISTS `employee_types`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `employee_types` (
  `id` int NOT NULL AUTO_INCREMENT,
  `key_name` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `hire_cost_cents` int NOT NULL,
  `prod_euros_per_sec` float NOT NULL,
  `prod_skill_per_sec` float DEFAULT '0',
  `prod_reputation_per_sec` float DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `key_name` (`key_name`),
  KEY `idx_employee_types_key_name` (`key_name`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `employee_types`
--

LOCK TABLES `employee_types` WRITE;
/*!40000 ALTER TABLE `employee_types` DISABLE KEYS */;
INSERT INTO `employee_types` VALUES (1,'commercial','Commercial',6000,2,0,0),(2,'engineer','Ingénieur',4800,0,1,0),(3,'marketing','Responsable Marketing',200000,0,0,0.2),(4,'service_manager','Chef de service',500000,0,0,0),(5,'cto','Directeur technique',700000,0,0,0),(6,'expert','Expert',900000,0,0,0),(7,'researcher','Chercheur',1200000,0,0,0);
/*!40000 ALTER TABLE `employee_types` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `holding_join_requests`
--

DROP TABLE IF EXISTS `holding_join_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `holding_join_requests` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `holding_id` int NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user` (`user_id`),
  KEY `holding_id` (`holding_id`),
  CONSTRAINT `holding_join_requests_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `companies` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `holding_join_requests_ibfk_2` FOREIGN KEY (`holding_id`) REFERENCES `holdings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `holding_join_requests`
--

LOCK TABLES `holding_join_requests` WRITE;
/*!40000 ALTER TABLE `holding_join_requests` DISABLE KEYS */;
/*!40000 ALTER TABLE `holding_join_requests` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `holding_members`
--

DROP TABLE IF EXISTS `holding_members`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `holding_members` (
  `user_id` int NOT NULL,
  `holding_id` int NOT NULL,
  `role` varchar(20) DEFAULT 'member',
  `contribution_percent` int DEFAULT '0',
  PRIMARY KEY (`user_id`,`holding_id`),
  KEY `idx_holding_members_holding` (`holding_id`),
  CONSTRAINT `holding_members_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `companies` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `holding_members_ibfk_2` FOREIGN KEY (`holding_id`) REFERENCES `holdings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `holding_members`
--

LOCK TABLES `holding_members` WRITE;
/*!40000 ALTER TABLE `holding_members` DISABLE KEYS */;
/*!40000 ALTER TABLE `holding_members` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `holding_purchased_upgrades`
--

DROP TABLE IF EXISTS `holding_purchased_upgrades`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `holding_purchased_upgrades` (
  `holding_id` int NOT NULL,
  `upgrade_id` int NOT NULL,
  `level` int DEFAULT '0',
  PRIMARY KEY (`holding_id`,`upgrade_id`),
  KEY `upgrade_id` (`upgrade_id`),
  CONSTRAINT `holding_purchased_upgrades_ibfk_1` FOREIGN KEY (`holding_id`) REFERENCES `holdings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `holding_purchased_upgrades_ibfk_2` FOREIGN KEY (`upgrade_id`) REFERENCES `holding_upgrades` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `holding_purchased_upgrades`
--

LOCK TABLES `holding_purchased_upgrades` WRITE;
/*!40000 ALTER TABLE `holding_purchased_upgrades` DISABLE KEYS */;
/*!40000 ALTER TABLE `holding_purchased_upgrades` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `holding_upgrades`
--

DROP TABLE IF EXISTS `holding_upgrades`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `holding_upgrades` (
  `id` int NOT NULL AUTO_INCREMENT,
  `key_name` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `base_cost_cents` bigint NOT NULL,
  `bonus_type` varchar(50) NOT NULL,
  `bonus_value` float NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `key_name` (`key_name`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `holding_upgrades`
--

LOCK TABLES `holding_upgrades` WRITE;
/*!40000 ALTER TABLE `holding_upgrades` DISABLE KEYS */;
INSERT INTO `holding_upgrades` VALUES (1,'prod_global','Production globale +1%',1000000,'production_global',0.01),(2,'hire_cost_reduction','Coût embauche -1%',1000000,'hire_cost_reduction',0.01),(3,'project_duration_reduction','Durée projets -1%',1000000,'project_duration_reduction',0.01),(4,'reputation_boost','Production réputation +2%',1000000,'reputation_boost',0.02),(5,'employee_cap','Employés max +1',1000000,'employee_cap',1);
/*!40000 ALTER TABLE `holding_upgrades` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `holdings`
--

DROP TABLE IF EXISTS `holdings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `holdings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `owner_user_id` int NOT NULL,
  `treasury_euros_cents` bigint DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `holdings`
--

LOCK TABLES `holdings` WRITE;
/*!40000 ALTER TABLE `holdings` DISABLE KEYS */;
/*!40000 ALTER TABLE `holdings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `projects`
--

DROP TABLE IF EXISTS `projects`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `projects` (
  `id` int NOT NULL AUTO_INCREMENT,
  `key_name` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `duration_sec` int NOT NULL,
  `cost_euros_cents` int NOT NULL,
  `cost_skill` int DEFAULT '0',
  `cost_reputation` int DEFAULT '0',
  `bonus_type` varchar(50) NOT NULL,
  `bonus_value` float NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `key_name` (`key_name`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `projects`
--

LOCK TABLES `projects` WRITE;
/*!40000 ALTER TABLE `projects` DISABLE KEYS */;
INSERT INTO `projects` VALUES (1,'recrutement_optimise','Recrutement optimisé','Réduit de 10% les coûts actuels d\'embauche de tous les employés',600,500000,1000,0,'hire_cost_reduction',0.1),(2,'formation_interne','Formation interne','Augmente de 5% la production globale',900,800000,2000,0,'production_global',0.05),(3,'marketing_digital','Marketing digital','Augmente de 10% la production globale de réputation',1200,1000000,2500,200,'reputation_boost',0.1),(4,'agrandissement_locaux','Agrandissement des locaux','Augmente la limite d\'employés de 3',300,200000,0,0,'employee_cap',3);
/*!40000 ALTER TABLE `projects` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `talent_milestones`
--

DROP TABLE IF EXISTS `talent_milestones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `talent_milestones` (
  `id` int NOT NULL AUTO_INCREMENT,
  `production_required` float NOT NULL,
  `talent_points` int NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `talent_milestones`
--

LOCK TABLES `talent_milestones` WRITE;
/*!40000 ALTER TABLE `talent_milestones` DISABLE KEYS */;
INSERT INTO `talent_milestones` VALUES (1,10,1),(2,50,1),(3,200,1),(4,500,1),(5,1000,1);
/*!40000 ALTER TABLE `talent_milestones` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `talent_node_requirements`
--

DROP TABLE IF EXISTS `talent_node_requirements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `talent_node_requirements` (
  `talent_id` int NOT NULL,
  `required_talent_id` int NOT NULL,
  PRIMARY KEY (`talent_id`,`required_talent_id`),
  KEY `required_talent_id` (`required_talent_id`),
  CONSTRAINT `talent_node_requirements_ibfk_1` FOREIGN KEY (`talent_id`) REFERENCES `talent_nodes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `talent_node_requirements_ibfk_2` FOREIGN KEY (`required_talent_id`) REFERENCES `talent_nodes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `talent_node_requirements`
--

LOCK TABLES `talent_node_requirements` WRITE;
/*!40000 ALTER TABLE `talent_node_requirements` DISABLE KEYS */;
INSERT INTO `talent_node_requirements` VALUES (4,1),(5,2),(6,3),(7,4),(7,5),(7,6),(8,7),(11,9),(12,10),(13,11),(14,11),(13,12),(14,12),(15,13),(15,14);
/*!40000 ALTER TABLE `talent_node_requirements` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `talent_nodes`
--

DROP TABLE IF EXISTS `talent_nodes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `talent_nodes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `key_name` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` text,
  `branch` varchar(50) NOT NULL,
  `tier` int NOT NULL,
  `position` int NOT NULL,
  `bonus_type` varchar(50) NOT NULL,
  `bonus_value` float NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `key_name` (`key_name`)
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `talent_nodes`
--

LOCK TABLES `talent_nodes` WRITE;
/*!40000 ALTER TABLE `talent_nodes` DISABLE KEYS */;
INSERT INTO `talent_nodes` VALUES (1,'prod_euro_1','Production € +10%','+10% production euros','production',1,0,'prod_euros',0.1),(2,'prod_skill_1','Production comp. +10%','+10% production compétences','production',1,1,'prod_skill',0.1),(3,'prod_rep_1','Production rép. +10%','+10% production réputation','production',1,2,'prod_rep',0.1),(4,'prod_euro_2','Production € +15%','+15% production euros','production',2,0,'prod_euros',0.15),(5,'prod_skill_2','Production comp. +15%','+15% production compétences','production',2,1,'prod_skill',0.15),(6,'prod_rep_2','Production rép. +15%','+15% production réputation','production',2,2,'prod_rep',0.15),(7,'prod_global_1','Production globale +10%','+10% production globale','production',3,1,'prod_global',0.1),(8,'prod_exponential','Croissance exponentielle','+5% prod. globale par tranche de 50 employés','production',4,1,'prod_exponential',0.05),(9,'project_cost_1','Coût projets -10%','-10% coût des projets','projects',1,0,'project_cost',0.1),(10,'project_duration_1','Durée projets -10%','-10% durée des projets','projects',1,1,'project_duration',0.1),(11,'project_cost_2','Coût projets -15%','-15% coût des projets','projects',2,0,'project_cost',0.15),(12,'project_duration_2','Durée projets -15%','-15% durée des projets','projects',2,1,'project_duration',0.15),(13,'research_efficiency','Efficacité chercheurs x2','Chercheurs x2 efficacité','projects',3,0,'researcher_efficiency',2),(14,'project_double_reward','Bonus projets +20%','+20% bonus des projets','projects',3,1,'project_reward',0.2),(15,'mega_projects','Méga-projets +25%','+25% bonus projets globaux','projects',4,1,'project_reward',0.25),(16,'holding_income_boost','Revenus holding','Placeholder','holding',1,0,'placeholder',0),(17,'holding_treasury_boost','Trésorerie holding','Placeholder','holding',1,1,'placeholder',0),(18,'holding_project_support','Soutien projets','Placeholder','holding',1,2,'placeholder',0);
/*!40000 ALTER TABLE `talent_nodes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `talents`
--

DROP TABLE IF EXISTS `talents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `talents` (
  `id` int NOT NULL AUTO_INCREMENT,
  `key_name` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `cost_points` int NOT NULL,
  `bonus_type` varchar(50) NOT NULL,
  `bonus_value` float NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `key_name` (`key_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `talents`
--

LOCK TABLES `talents` WRITE;
/*!40000 ALTER TABLE `talents` DISABLE KEYS */;
/*!40000 ALTER TABLE `talents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ticket_milestones`
--

DROP TABLE IF EXISTS `ticket_milestones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ticket_milestones` (
  `id` int NOT NULL AUTO_INCREMENT,
  `production_required` float NOT NULL,
  `tickets_reward` int NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ticket_milestones`
--

LOCK TABLES `ticket_milestones` WRITE;
/*!40000 ALTER TABLE `ticket_milestones` DISABLE KEYS */;
INSERT INTO `ticket_milestones` VALUES (1,1,1),(2,5,1),(3,20,2),(4,100,3),(5,500,5);
/*!40000 ALTER TABLE `ticket_milestones` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `email` varchar(255) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `pseudo` varchar(80) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-02-05 20:04:31
