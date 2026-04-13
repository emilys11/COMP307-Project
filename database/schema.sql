-- Database schema will go here
CREATE DATABASE p3;

USE p3;

CREATE TABLE Users (
    id VARCHAR(9) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL
);