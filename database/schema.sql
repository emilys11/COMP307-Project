-- Database schema will go here
USE comp-307-db;

CREATE TABLE Users (
    id VARCHAR(9) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    type VARCHAR(255) NOT NULL,
);

ALTER TABLE Users 
ADD COLUMN verified BOOLEAN DEFAULT FALSE,
ADD COLUMN verification_token VARCHAR(255);