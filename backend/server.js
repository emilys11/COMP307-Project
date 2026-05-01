// Emily Smelyansky, Megan D'Angelo, Gabriella Tartaglia
var mysql = require('mysql2');
const PORT = 3000;
const express = require("express");
const path = require("path");
const app = express();
const bcrypt = require("bcrypt");

const nodemailer = require("nodemailer");
const { v4: uuidv4 } = require("uuid");
require("dotenv").config();

const session = require("express-session");

var con = mysql.createConnection({
    host: "127.0.0.1",
    port: 3306,
    user: "cs307-user",
    password: "DGYDXiWhVictpycCqlVJ",
    database: "comp-307-db"
});

con.connect(err => {
    if (err) {
        console.error("something wrong with db connection: ", err);
        return;
    }
    console.log("db connected");
});

//middleware json
app.use(express.json());
//middleware for user sessions
app.set("trust proxy", 1);
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        maxAge: 3600000 * 3 //3 hours
    }
}))
app.use(express.static(path.join(__dirname, "../frontend")));


//function that assures ONLY LOGGED IN USERS CAN ACCESS PAGE
function requireLogin(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({ message: "not logged in" });
    }
    next();//move to next middleware function in stack otherwise
}


//brevo smtp config
const transporter = nodemailer.createTransport({
    host: "smtp-relay.brevo.com",
    port: 587,
    secure: false,
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
});

//registering
app.post("/register", async (req, res) => {
    const { id, email, password } = req.body;

    //make sure it's a mcgill email
    if (!(email.endsWith("@mcgill.ca") || email.endsWith("@mail.mcgill.ca"))) {
        return res.json({ message: "invalid McGill email" });
    }

    const hashed = await bcrypt.hash(password, 10);

    const token = uuidv4();

    //get type: is the user a user or owner?
    let type = "user";
    if (email.endsWith("@mcgill.ca")) {
        type = "owner";
    }

    //inserting user into users table in db
    con.query(
        "INSERT INTO Users (id,email, password,type,verified,verification_token) VALUES (?,?,?,?,?,?)",
        [id, email, hashed, type, false, token],
        async (err) => {
            if (err) {
                console.log("DB ERROR:", err);
                return res.json({ message: "registration failed" });
            }

            const link = `${process.env.BASE_URL}/verify/${token}`;

            //SEND AN EMAIL FOR VERIFICATION LINK
            try {
                await transporter.sendMail({
                    from: `"MeetMeMcGill" <meetmemcgill.noreply@gmail.com>`,
                    to: email,
                    subject: "Verify your email",
                    html:
                        `<h1>Welcome to MeetMeMcGill!</h1>
                        <p>Click below to verify your account:</p>
                        <a href="${link}">${link}</a>`
                });

                res.json({ message: "Registration success. Check email to verify your account" });

            } catch (err) {
                console.log("EMAIL ERROR:", err);
                res.json({ message: "email failed to send" });
            }

        }
    );
});

//email verification
app.get("/verify/:token", (req, res) => {
    const { token } = req.params;

    con.query(
        "SELECT * FROM Users WHERE verification_token = ?",
        [token],
        (err, results) => {
            if (results.length === 0) {
                return res.send("Invalid token");
            }

            con.query(
                "UPDATE Users SET verified = TRUE, verification_token = NULL WHERE verification_token = ?",
                [token],
                () => {
                    res.send("Email verified successfully! You can try logging in now");
                }
            );
        }
    );
});



//logging in
app.post("/login", (req, res) => {
    const { email, password } = req.body;

    con.query(
        "SELECT * FROM Users WHERE email = ?",
        [email],
        async (err, results) => {

            if (results.length === 0) {
                return res.json({ message: "no user found" });
            }

            const user = results[0];

            const match = await bcrypt.compare(password, user.password);

            if (!match) {
                return res.json({ message: "wrong password" });
            }

            if (!user.verified) {
                return res.json({ message: "please verify your email" });
            }

            //store user info in session
            req.session.user = {
                id: user.id,
                email: user.email,
                type: user.type
            }

            console.log("SESSION AFTER LOGIN:", req.session.user);

            res.json({
                message: "login success",
                user: {
                    id: user.id,
                    email: user.email,
                    type: user.type
                }
            });
        }
    );
});

//current user logged in
app.get("/currentuser", (req, res) => {
    if (!req.session.user) return res.status(401).json({ message: "not logged in" });

    res.json(req.session.user);
})


//logging out
app.post("/logout", (req, res) => {
    req.session.destroy(err => {

        if (err) return res.status(500).json({ message: "logout failed" });

        res.clearCookie("connect.sid"); //cookie name
        res.json({ message: "logout succcess" });
    });
});

//owner bookings 
app.get("/api/bookings/owner/:id", requireLogin, (req, res) => {
    const ownerId = req.params.id;

    con.query(
        `SELECT b.title, b.type, s.id AS slot_id, s.date, s.start_time, s.end_time, b.status, 
                s.is_available, s.is_public, u.email AS owner_email
        FROM bookings b
        JOIN slots s ON s.booking_id = b.id
        JOIN Users u ON b.owner_id = u.id
        WHERE b.owner_id = ? 
          AND (b.status = 'approved' OR (b.status = 'pending' AND b.type = 2))`,
        [ownerId],
        (err, rows) => {
            if (err) {
                console.log(err);
                return res.status(500).json({ error: "database error" });
            }
            res.json(rows);
        });
}

)

//user bookings
app.get("/api/bookings/user/:id", requireLogin, (req, res) => {
    const userId = req.params.id;

    con.query(
        `SELECT b.title, b.type, s.id AS slot_id,s.date, s.start_time, s.end_time,b.status, owner.email AS owner_email
        FROM booking_members bm
        JOIN bookings b ON bm.booking_id = b.id
        JOIN slots s ON bm.slot_id = s.id
        JOIN Users owner ON b.owner_id = owner.id
        WHERE bm.user_id = ? AND b.status = 'approved' AND bm.status = 'invited';`,
        [userId],
        (err, results) => {
            if (err) {
                console.log("DB ERROR:", err);
                return res.status(500).json({ error: "database error" });
            }

            const mapped = results.map(r => ({ ...r, members: [] }));
            res.json(mapped);
        }
    );
});

app.get("/profs", (req, res) => {
    con.query(
        "SELECT id, email FROM Users WHERE type = 'owner'",
        (err, results) => {
            if (err) {
                console.log("DB ERROR:", err);
                return res.status(500).json({ error: "database error" });
            }

            res.json(results);
        }
    );
});

app.get("/profs/:id/slots", requireLogin, (req, res) => {
    const ownerId = req.params.id;

    con.query(
        `SELECT s.id, s.date, s.start_time, s.end_time, s.is_available, s.vote_count, s.is_public, b.title, b.type
        FROM slots s
        JOIN bookings b ON s.booking_id = b.id
        WHERE b.owner_id = ? AND s.is_public = 1
        ORDER BY s.date, s.start_time`,
        [ownerId],
        (err, results) => {
            if (err) {
                console.log("DB ERROR:", err);
                return res.status(500).json({ error: "database error" });
            }
            res.json(results);
        }
    );
});

app.get("/owner/:id/requests", requireLogin, (req, res) => {
    const ownerId = req.params.id;

    con.query(
        `SELECT bm.id AS request_id,bm.slot_id,bm.user_id,bm.status AS member_status,b.title,
        s.date,s.start_time,s.end_time,u.email AS user_email
        FROM booking_members bm
        LEFT JOIN slots s ON bm.slot_id = s.id
        JOIN bookings b ON bm.booking_id = b.id
        JOIN Users u    ON bm.user_id    = u.id
        WHERE b.owner_id = ? AND bm.status = 'reserved'
        ORDER BY s.date IS NULL, s.date, s.start_time`,
        [ownerId],
        (err, results) => {
            if (err) {
                return res.status(500).json({ error: "database error" });
            }
            res.json(results);
        }
    );
});

app.post("/slots/:id/request", requireLogin, (req, res) => {
    const slotId = req.params.id;
    const userId = req.session.user.id;

    con.query(
        `SELECT s.*, b.type, b.owner_id, b.title
        FROM slots s
        JOIN bookings b ON s.booking_id = b.id
        WHERE s.id = ? AND s.is_available = TRUE`,
        [slotId],
        (err, results) => {
            if (err || results.length === 0) {
                return res.status(400).json({ error: "slot not available" });
            }

            const slot = results[0];

            // prevent same user from booking same slot twice
            con.query(
                `SELECT id FROM booking_members 
                WHERE slot_id = ? AND user_id = ?`,
                [slotId, userId],
                (dupErr, dupResults) => {
                    if (dupErr) {
                        console.log("DUPLICATE CHECK ERROR:", dupErr);
                        return res.status(500).json({ error: "database error" });
                    }

                    if (dupResults.length > 0) {
                        return res.status(400).json({ error: "you already booked this slot" });
                    }

                    const memberId = uuidv4();

                    // TYPE 3: office hours = automatic booking, no request
                    if (slot.type === 3) {
                        con.query(
                            `INSERT INTO booking_members (id, booking_id, slot_id, user_id, status)
                            VALUES (?, ?, ?, ?, 'invited')`,
                            [memberId, slot.booking_id, slotId, userId],
                            (err2) => {
                                if (err2) {
                                    console.log("TYPE 3 BOOKING ERROR:", err2);
                                    return res.status(500).json({ error: "booking failed" });
                                }

                                con.query(
                                    "UPDATE bookings SET status = 'approved' WHERE id = ?",
                                    [slot.booking_id],
                                    (err3) => {
                                        if (err3) {
                                            console.log("TYPE 3 APPROVE ERROR:", err3);
                                            return res.status(500).json({ error: "booking status update failed" });
                                        }

                                        res.json({ message: "office hour booked" });
                                    }
                                );
                            }
                        );
                        return;
                    }

                    // TYPE 2: group meeting — cast a vote, no owner request
                    if (slot.type === 2) {
                        // check for duplicate vote
                        con.query(
                            `SELECT id FROM slot_votes WHERE slot_id = ? AND user_id = ?`,
                            [slotId, userId],
                            (voteCheckErr, voteCheckResults) => {
                                if (voteCheckErr) {
                                    return res.status(500).json({ error: "database error" });
                                }

                                if (voteCheckResults.length > 0) {
                                    return res.status(400).json({ error: "you already voted for this slot" });
                                }

                                const voteId = uuidv4();
                                con.query(
                                    `INSERT INTO slot_votes (id, slot_id, user_id) VALUES (?, ?, ?)`,
                                    [voteId, slotId, userId],
                                    (err2) => {
                                        if (err2) {
                                            return res.status(500).json({ error: "vote failed" });
                                        }
                                        con.query(
                                            "UPDATE slots SET vote_count = vote_count + 1 WHERE id = ?",
                                            [slotId]
                                        );
                                        res.json({ message: "vote cast" });
                                    }
                                );
                            }
                        );
                        return;
                    }

                    // TYPE 1: send request to owner
                    con.query(
                        `INSERT INTO booking_members (id, booking_id, slot_id, user_id, status)
                         VALUES (?, ?, ?, ?, 'reserved')`,
                        [memberId, slot.booking_id, slotId, userId],
                        (err2) => {
                            if (err2) {
                                console.log("DB ERROR:", err2);
                                return res.status(500).json({ error: "insert failed" });
                            }

                            con.query(
                                "UPDATE slots SET is_available = FALSE WHERE id = ?",
                                [slotId]
                            );

                            res.json({ message: "request sent" });
                        }
                    );
                }
            );
        }
    );
});

app.post("/slots/:id/approve", requireLogin, (req, res) => {
    const slotId = req.params.id;
    const { requestId } = req.body;

    con.query(
        `SELECT bm.id AS member_id, bm.booking_id, bm.slot_id, u.email, b.title, s.date, s.start_time, s.end_time
        FROM booking_members bm
        JOIN Users u ON bm.user_id = u.id
        JOIN bookings b ON bm.booking_id = b.id
        LEFT JOIN slots s ON bm.slot_id = s.id
        WHERE bm.slot_id = ? AND bm.status = 'reserved'`,
        [slotId],
        (err, results) => {
            if (err) {
                console.log("APPROVE SELECT ERROR:", err);
                return res.status(500).json({ error: "database error" });
            }

            // CASE 1: slot-based request
            if (results && results.length > 0) {
                const row = results[0];

                con.query(
                    "UPDATE booking_members SET status = 'invited' WHERE id = ?",
                    [row.member_id],
                    (err1) => {
                        if (err1) return res.status(500).json({ error: "member update failed" });

                        con.query(
                            "UPDATE bookings SET status = 'approved' WHERE id = ?",
                            [row.booking_id],
                            async (err2) => {
                                if (err2) return res.status(500).json({ error: "booking update failed" });

                                try {
                                    await transporter.sendMail({
                                        from: `"MeetMeMcGill" <meetmemcgill.noreply@gmail.com>`,
                                        to: row.email,
                                        subject: "Booking Approved",
                                        html: `
                                            <h2>Your booking was approved!</h2>
                                            <p><strong>Title:</strong> ${row.title}</p>
                                            <p><strong>Date:</strong> ${row.date}</p>
                                            <p><strong>Time:</strong> ${row.start_time} - ${row.end_time}</p>
                                        `
                                    });
                                } catch (emailErr) {
                                    console.log("APPROVAL EMAIL ERROR:", emailErr);
                                }

                                res.json({ message: "approved slot + email sent" });
                            }
                        );
                    }
                );
                return;
            }

            // CASE 2: Type 1 request
            con.query(
                `SELECT bm.id AS member_id, bm.booking_id, u.email, b.title, s.date, s.start_time, s.end_time
                FROM booking_members bm
                JOIN Users u ON bm.user_id = u.id
                JOIN bookings b ON bm.booking_id = b.id
                LEFT JOIN slots s ON bm.slot_id = s.id
                WHERE bm.id = ? AND bm.status = 'reserved'`,
                [requestId],
                (err3, results2) => {
                    if (err3) {
                        console.log("TYPE1 APPROVE SELECT ERROR:", err3);
                        return res.status(500).json({ error: "database error" });
                    }

                    if (!results2 || results2.length === 0) {
                        return res.status(400).json({ error: "request not found" });
                    }

                    const row = results2[0];

                    con.query(
                        "UPDATE bookings SET status = 'approved' WHERE id = ?",
                        [row.booking_id],
                        (err4) => {
                            if (err4) return res.status(500).json({ error: "booking update failed" });

                            con.query(
                                "UPDATE booking_members SET status = 'invited' WHERE id = ?",
                                [row.member_id],
                                async (err5) => {
                                    if (err5) return res.status(500).json({ error: "member update failed" });

                                    try {
                                        await transporter.sendMail({
                                            from: `"MeetMeMcGill" <meetmemcgill.noreply@gmail.com>`,
                                            to: row.email,
                                            subject: "Meeting Request Approved",
                                            html: `
                                                <h2>Your meeting request was approved!</h2>
                                                <p><strong>Title:</strong> ${row.title}</p>
                                                <p><strong>Date:</strong> ${row.date}</p>
                                                <p><strong>Time:</strong> ${row.start_time} - ${row.end_time}</p>
                                            `
                                        });
                                    } catch (emailErr) {
                                        console.log("TYPE1 APPROVAL EMAIL ERROR:", emailErr);
                                    }

                                    res.json({ message: "approved type1 + email sent" });
                                }
                            );
                        }
                    );
                }
            );
        }
    );
});

app.post("/slots/:id/reject", requireLogin, (req, res) => {
    const slotId = req.params.id;

    //get booking_id first
    con.query(
        "SELECT booking_id FROM slots WHERE id = ?",
        [slotId],
        (err, results) => {
            if (err || results.length === 0) {
                return res.status(400).json({ error: "slot not found" });
            }

            const bookingId = results[0].booking_id;

            //delete members
            con.query(
                "DELETE FROM booking_members WHERE slot_id = ?",
                [slotId],
                () => {

                    //delete slot
                    con.query(
                        "DELETE FROM slots WHERE id = ?",
                        [slotId],
                        () => {

                            //delete booking
                            con.query(
                                "DELETE FROM bookings WHERE id = ?",
                                [bookingId],
                                () => {
                                    res.json({ message: "request rejected + cleaned" });
                                }
                            );
                        }
                    );
                }
            );
        }
    );
});

//cancel slot
app.post("/slots/:id/cancel", requireLogin, (req, res) => {
    const slotId = req.params.id;
    const userId = req.session.user.id;
    const type = req.body.type;

    if (type === 1) {
        // type 1: delete the whole booking from the database
        con.query(
            "SELECT booking_id FROM slots WHERE id = ?",
            [slotId],
            (err, results) => {
                if (err || results.length === 0) {
                    return res.status(400).json({ error: "slot not found" });
                }

                const bookingId = results[0].booking_id;

                con.query("DELETE FROM booking_members WHERE slot_id = ?", [slotId], () => {
                    con.query("DELETE FROM slots WHERE id = ?", [slotId], () => {
                        con.query("DELETE FROM bookings WHERE id = ?", [bookingId], () => {
                            res.json({ message: "type 1 booking deleted" });
                        });
                    });
                });
            }
        );

    } else {
        // type 2 or 3: just remove user as member and free up the slot
        con.query(
            "DELETE FROM booking_members WHERE slot_id = ? AND user_id = ?",
            [slotId, userId],
            (err, result) => {
                if (err || result.affectedRows === 0) {
                    return res.status(400).json({ error: "cancel failed" });
                }

                con.query(
                    "UPDATE slots SET is_available = TRUE WHERE id = ?",
                    [slotId],
                    () => {
                        res.json({ message: "booking cancelled, slot now available" });
                    }
                );
            }
        );
    }
});

//owner creates a slot
app.post("/api/slots/create", requireLogin, (req, res) => {
    const { title, date, start, end, type, weeks, slots } = req.body;
    const ownerId = req.session.user.id;
    const bookingId = uuidv4();
    const numWeeks = weeks || 1;

    con.query(
        `INSERT INTO bookings (id, owner_id, title, type, status, is_recurring, recurrence_weeks)
        VALUES (?, ?, ?, ?, 'approved', ?, ?)`,
        [bookingId, ownerId, title, type, type === 3 ? 1 : 0, type === 3 ? numWeeks : null],
        (err) => {
            if (err) return res.status(500).json({ error: err.message });

            // type 2 — insert multiple slots
            if (type === 2) {
                let completed = 0;
                slots.forEach(slot => {
                    con.query(
                        `INSERT INTO slots (id, booking_id, date, start_time, end_time, is_available, is_public)
                        VALUES (?, ?, ?, ?, ?, TRUE, FALSE)`,
                        [uuidv4(), bookingId, slot.date, slot.start, slot.end],
                        (err2) => {
                            if (err2) return res.status(500).json({ error: err2.message });
                            completed++;
                            if (completed === slots.length) {
                                res.json({ message: "group meeting created", bookingId });
                            }
                        }
                    );
                });
                return;
            }

            // type 3 — existing recurring logic
            const slotInserts = [];
            for (let i = 0; i < numWeeks; i++) {
                const slotDate = new Date(date + "T00:00:00");
                slotDate.setDate(slotDate.getDate() + i * 7);
                slotInserts.push([uuidv4(), bookingId, slotDate.toISOString().split("T")[0], start, end, true]);
            }

            let completed = 0;
            slotInserts.forEach(slot => {
                con.query(
                    `INSERT INTO slots (id, booking_id, date, start_time, end_time, is_available)
                    VALUES (?, ?, ?, ?, ?, ?)`,
                    slot,
                    (err2) => {
                        if (err2) return res.status(500).json({ error: err2.message });
                        completed++;
                        if (completed === slotInserts.length) {
                            res.json({ message: "slots created", bookingId });
                        }
                    }
                );
            });
        }
    );
});


app.post("/api/requests/create", requireLogin, (req, res) => {
    const { title, date, start, end, ownerId } = req.body;
    console.log("REQUEST BODY:", req.body);
    const userId = req.session.user.id;

    const bookingId = uuidv4();
    const requestId = uuidv4();

    const slotId = uuidv4();

    con.query(
        `INSERT INTO bookings (id, owner_id, title, type, status)
        VALUES (?, ?, ?, ?, 'pending')`,
        [bookingId, ownerId, title, 1],
        (errBooking) => {

            if (errBooking) {
                console.log("BOOKING ERROR:", errBooking);
                return res.status(500).json({ error: "booking failed" });
            }

            // create slot with requested time
            con.query(
                `INSERT INTO slots (id, booking_id, date, start_time, end_time, is_available)
                VALUES (?, ?, ?, ?, ?, FALSE)`,
                [slotId, bookingId, date, start + ":00", end + ":00"],
                (errSlot) => {

                    if (errSlot) {
                        console.log("SLOT ERROR:", errSlot);
                        return res.status(500).json({ error: "slot failed" });
                    }

                    // link user to this slot
                    con.query(
                        `INSERT INTO booking_members (id, booking_id, slot_id, user_id, status)
                        VALUES (?, ?, ?, ?, 'reserved')`,
                        [requestId, bookingId, slotId, userId],
                        (err2) => {
                            if (err2) {
                                console.log("REQUEST ERROR:", err2);
                                return res.status(500).json({ error: "request failed" });
                            }

                            con.query(
                                "SELECT email FROM Users WHERE id = ?",
                                [ownerId],
                                async (errOwner, ownerResults) => {
                                    if (errOwner || ownerResults.length === 0) {
                                        console.log("OWNER EMAIL LOOKUP ERROR:", errOwner);
                                        return res.json({ message: "request created, owner email not found" });
                                    }

                                    const ownerEmail = ownerResults[0].email;

                                    try {
                                        await transporter.sendMail({
                                            from: `"MeetMeMcGill" <meetmemcgill.noreply@gmail.com>`,
                                            to: ownerEmail,
                                            subject: "New Meeting Request",
                                            html: `
                    <h2>You have a new meeting request</h2>
                    <p><strong>From:</strong> ${req.session.user.email}</p>
                    <p><strong>Title:</strong> ${title}</p>
                    <p><strong>Date:</strong> ${date}</p>
                    <p><strong>Time:</strong> ${start} - ${end}</p>
                    <p>Please log in to approve or reject this request.</p>
                `
                                        });

                                        res.json({ message: "request created + owner email sent" });

                                    } catch (emailErr) {
                                        console.log("OWNER REQUEST EMAIL ERROR:", emailErr);
                                        res.json({ message: "request created, but email failed" });
                                    }
                                }
                            );
                        }
                    );
                }
            );
        });
});

app.post("/api/slots/:id/toggleprivacy", requireLogin, (req, res) => {
    const slotId = req.params.id;
    const ownerId = req.session.user.id;

    con.query(
        `SELECT s.is_public FROM slots s
        JOIN bookings b ON s.booking_id = b.id
        WHERE s.id = ? AND b.owner_id = ?`,
        [slotId, ownerId],
        (err, results) => {
            if (err || results.length === 0) {
                return res.status(403).json({ error: "slot not found" });
            }

            const newValue = !results[0].is_public;

            con.query(
                "UPDATE slots SET is_public = ? WHERE id = ?",
                [newValue, slotId],
                (err2) => {
                    if (err2) return res.status(500).json({ error: "update failed" });
                    res.json({ message: "privacy toggled", is_public: newValue });
                }
            );
        }
    );
});

//owner deletes slot
app.delete("/api/slots/:id", requireLogin, (req, res) => {
    const slotId = req.params.id;
    const ownerId = req.session.user.id;

    con.query(
        `SELECT s.id, s.booking_id, b.type FROM slots s
         JOIN bookings b ON s.booking_id = b.id
         WHERE s.id = ? AND b.owner_id = ?`,
        [slotId, ownerId],
        (err, results) => {
            if (err || results.length === 0) {
                return res.status(403).json({ error: "slot not found" });
            }

            const { booking_id: bookingId, type } = results[0];

            con.query("DELETE FROM slot_votes WHERE slot_id = ?", [slotId], () => {
                con.query("DELETE FROM booking_members WHERE slot_id = ?", [slotId], () => {
                    con.query("DELETE FROM slots WHERE id = ?", [slotId], () => {
                        con.query(
                            "SELECT COUNT(*) AS count FROM slots WHERE booking_id = ?",
                            [bookingId],
                            (err2, countRows) => {
                                if (err2) return res.status(500).json({ error: "delete failed" });

                                const remaining = countRows[0].count;
                                if (remaining === 0) {
                                    con.query("DELETE FROM bookings WHERE id = ?", [bookingId], (err3) => {
                                        if (err3) return res.status(500).json({ error: "delete failed" });
                                        res.json({ message: "slot and booking deleted" });
                                    });
                                } else {
                                    res.json({ message: "slot deleted" });
                                }
                            }
                        );
                    });
                });
            });
        }
    );
});

app.post("/slots/:id/finalize", requireLogin, async (req, res) => {
    const slotId = req.params.id;
    const { recurring, weeks } = req.body;

    // get slot + booking info directly, don't rely on voters for bookingId
    con.query(
        `SELECT s.booking_id, s.date, s.start_time, s.end_time, b.title
         FROM slots s
         JOIN bookings b ON s.booking_id = b.id
         WHERE s.id = ?`,
        [slotId],
        (err, slotRows) => {
            if (err || slotRows.length === 0) {
                return res.status(400).json({ error: "slot not found" });
            }

            const { booking_id: bookingId, date, start_time, end_time, title } = slotRows[0];

            // get all voters for this slot
            con.query(
                `SELECT sv.user_id, u.email
                 FROM slot_votes sv
                 JOIN Users u ON sv.user_id = u.id
                 WHERE sv.slot_id = ?`,
                [slotId],
                async (err2, voters) => {
                    if (err2) return res.status(500).json({ error: err2.message });

                    // update booking to approved
                    con.query(
                        `UPDATE bookings SET status = 'approved', is_recurring = ?, recurrence_weeks = ? WHERE id = ?`,
                        [recurring ? 1 : 0, recurring ? parseInt(weeks) : null, bookingId],
                        async (err3) => {
                            if (err3) return res.status(500).json({ error: err3.message });

                            // insert recurring slots if needed
                            if (recurring && weeks > 1) {
                                for (let i = 1; i < parseInt(weeks); i++) {
                                    const newDate = new Date(date);
                                    newDate.setDate(newDate.getDate() + i * 7);
                                    const dateStr = newDate.toISOString().split("T")[0];
                                    con.query(
                                        `INSERT INTO slots (id, booking_id, date, start_time, end_time, is_available, is_public)
                                         VALUES (?, ?, ?, ?, ?, FALSE, FALSE)`,
                                        [uuidv4(), bookingId, dateStr, start_time, end_time]
                                    );
                                }
                            }

                            // add voters as members and email them
                            if (voters.length === 0) {
                                return res.json({ message: "finalized with no members" });
                            }

                            let completed = 0;
                            voters.forEach(voter => {
                                con.query(
                                    `INSERT IGNORE INTO booking_members (id, booking_id, slot_id, user_id, status)
                                     VALUES (?, ?, ?, ?, 'invited')`,
                                    [uuidv4(), bookingId, slotId, voter.user_id],
                                    async (err4) => {
                                        if (err4) console.log("MEMBER INSERT ERROR:", err4);

                                        try {
                                            await transporter.sendMail({
                                                from: `"MeetMeMcGill" <meetmemcgill.noreply@gmail.com>`,
                                                to: voter.email,
                                                subject: `Meeting Confirmed: ${title}`,
                                                html: `
                                                    <h2>Your meeting has been confirmed!</h2>
                                                    <p><strong>Title:</strong> ${title}</p>
                                                    <p><strong>Date:</strong> ${new Date(date).toDateString()}</p>
                                                    <p><strong>Time:</strong> ${start_time.slice(0, 5)} - ${end_time.slice(0, 5)}</p>
                                                `
                                            });
                                        } catch (e) {
                                            console.log("EMAIL ERROR:", e);
                                        }

                                        completed++;
                                        if (completed === voters.length) {
                                            res.json({ message: "finalized and members notified" });
                                        }
                                    }
                                );
                            });
                        }
                    );
                }
            );
        }
    );
});

//send to index.html(login page)
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "../frontend/index.html"));
});

//send to dashboard
app.get("/dashboard.html", (req, res) => {
    res.sendFile(path.join(__dirname, "../frontend/dashboard.html"));
});

app.get("/profcalender.html", (req, res) => {
    res.sendFile(path.join(__dirname, "../frontend/profcalendar.html"));
});


//start the server
app.listen(PORT);