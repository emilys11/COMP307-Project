-- Emily Smelyansky, Megan D'Angelo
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

create table bookings (
  id VARCHAR(36) primary key,
  owner_id VARCHAR(9),
  title varchar(255) not null,
  type tinyint check (type in (1, 2, 3)),
  status enum('pending', 'approved', 'rejected'),
  is_recurring boolean default false,
  recurrence_weeks int,
  created_at datetime default current_timestamp,
  foreign key (owner_id) references Users(id)
);

create table slots (
  id VARCHAR(36) primary key,
  booking_id VARCHAR(36),
  date date not null,
  start_time time not null,
  end_time time not null,
  is_available boolean default true,
  is_public boolean default false,
  foreign key (booking_id) references bookings(id)
);

create table booking_members (
  id char(36) primary key,
  booking_id VARCHAR(36),
  slot_id VARCHAR(36),
  user_id VARCHAR(9),
  status enum('invited', 'reserved', 'voted'),
  foreign key (booking_id) references bookings(id),
  foreign key (slot_id) references slots(id),
  foreign key (user_id) references Users(id)
);

/*8:00 - 20:00 TIME CONSTRAINT*/
ALTER TABLE slots
ADD CONSTRAINT valid_time_range
CHECK (
    start_time >= '08:00:00' AND
    end_time <= '20:00:00' AND
    start_time < end_time
);

CREATE TABLE slot_votes (
  id VARCHAR(36) PRIMARY KEY,
  slot_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(9) NOT NULL,
  FOREIGN KEY (slot_id) REFERENCES slots(id),
  FOREIGN KEY (user_id) REFERENCES Users(id),
  UNIQUE KEY unique_vote (slot_id, user_id)
);

ALTER TABLE slots ADD COLUMN vote_count INT DEFAULT 0;