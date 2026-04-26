-- Database schema will go here
USE comp-307-db;

CREATE TABLE Users (
    id VARCHAR(9) PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    type VARCHAR(255) NOT NULL,
<<<<<<< HEAD
);

ALTER TABLE Users 
ADD COLUMN verified BOOLEAN DEFAULT FALSE,
ADD COLUMN verification_token VARCHAR(255);
=======
    verified BOOLEAN DEFAULT FALSE,
    verification_token VARCHAR(255)
);

create table bookings (
  id VARCHAR(9) primary key,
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

/*USER BOOKINGS FETCH*/
SELECT b.title, b.type, s.date, s.start_time, s.end_time, b.status
FROM booking_members bm
JOIN bookings b ON bm.booking_id = b.id
JOIN slots s ON bm.slot_id = s.id
WHERE bm.user_id = ? AND b.status = 'approved';

/*OWNER BOOKINGS FETCH*/
SELECT b.title, b.type, s.date, s.start_time, s.end_time, b.status, s.is_available
FROM bookings b
JOIN slots s ON s.booking_id = b.id
WHERE b.owner_id = ?;

/*ADD NEW BOOKING (with time constraint check)*/
SELECT COUNT(*) as conflicts
FROM booking_members bm
JOIN bookings b ON bm.booking_id = b.id
JOIN slots s ON bm.slot_id = s.id
WHERE bm.user_id = ?
  AND b.status = 'approved'
  AND s.date = ?
  AND s.start_time < ?
  AND s.end_time > ?;
>>>>>>> 10d488bcdad32730bb2439aa238349ed2bbd131d
