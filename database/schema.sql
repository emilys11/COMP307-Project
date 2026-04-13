-- Database schema will go here
CREATE DATABASE p3;

USE p3;

CREATE DATABASE booking_app;

USE booking_app;

CREATE TABLE Users (
    id INT PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL
);