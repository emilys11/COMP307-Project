var mysql = require('mysql2');
const PORT = 3000;
const express = require("express");
const path = require("path");
const app = express();
const bcrypt = require("bcrypt");

const nodemailer = require("nodemailer");
const{v4:uuidv4} = require("uuid");
require("dotenv").config();

const session  = require("express-session");

var con   = mysql.createConnection({
  host: "127.0.0.1",
  port : 3306,
  user: "cs307-user",
  password:"DGYDXiWhVictpycCqlVJ",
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
    resave:false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false,
        sameSite:"lax",
        maxAge:3600000*3 //3 hours
    }
}))
app.use(express.static(path.join(__dirname, "../frontend")));


//function that assures ONLY LOGGED IN USERS CAN ACCESS PAGE
function requireLogin(req,res,next){
    if(!req.session.user){
        return res.status(401).json({message:"not logged in"});
    }
    next();//move to next middleware function in stack otherwise
}


//brevo smtp config
const transporter = nodemailer.createTransport({
    host:"smtp-relay.brevo.com",
    port: 587,
    secure: false,
    auth:{
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
});

//registering
app.post("/register", async (req, res) => {
    const {id,email, password} = req.body;

    //make sure it's a mcgill email
    if (!(email.endsWith("@mcgill.ca") || email.endsWith("@mail.mcgill.ca"))) {
        return res.json({message:"invalid McGill email"});
    }

    const hashed = await bcrypt.hash(password, 10);

    const token = uuidv4();

    //get type: is the user a user or owner?
    let type = "user";
    if (email.endsWith("@mcgill.ca")){
        type = "owner";
    }

    //inserting user into users table in db
    con.query(
        "INSERT INTO Users (id,email, password,type,verified,verification_token) VALUES (?,?,?,?,?,?)",
        [id,email, hashed,type,false,token],
        async (err) => {
            if (err) {
                console.log("DB ERROR:", err);
                return res.json({message:"registration failed"});
            }

            const link= `${process.env.BASE_URL}/verify/${token}`;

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

                res.json({message:"Registration success. Check email to verify your account"});

            } catch (err) {
                console.log("EMAIL ERROR:", err);
                res.json({message: "email failed to send"});
            }

        }
    );
});

//email verification
app.get("/verify/:token", (req, res) => {
    const {token} = req.params;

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
    const {email, password} = req.body;

    con.query(
        "SELECT * FROM Users WHERE email = ?",
        [email],
        async (err, results) => {
            //nothing in results means user does not exist
            if (results.length === 0) {
                return res.json({message:"no user found"});
            }

            const user = results[0];

            //check if password enter matches the one in table
            const match = await bcrypt.compare(password, results[0].password);

            if (!match) {
                return res.json({message:"wrong password"});
            }

            if (!user.verified) {
                return res.json({message: "please verify your email"});
            }

            //store user info in session
            req.session.user = {
                id: user.id,
                email: user.email,
                type: user.type
            }
            console.log("SESSION AFTER LOGIN:", req.session.user);

            res.json({message:"login success"});
        }
    );
});

//current user logged in
app.get("/currentuser",(req,res)=>{
    if(!req.session.user) return res.status(401).json({message:"not logged in"});

    res.json(req.session.user);
})


//logging out
app.post("/logout",(req,res) => {
    req.session.destroy(err =>{

        if(err) return res.status(500).json({message: "logout failed"});
        
        res.clearCookie("connect.sid"); //cookie name
        res.json({message:"logout succcess"});
    });
});

app.get("/profs", requireLogin, (req, res) => {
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
        "SELECT * FROM Slots WHERE owner_id = ?",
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
    "SELECT * FROM Slots WHERE owner_id=? AND status='requested'",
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

app.post("/slots/:id/request", requireLogin, (req, res) => {
    const slotId = req.params.id;

    // TEMP: hardcoded user (for demo)
    const userId = req.session.user.id;

    con.query(
        "UPDATE Slots SET status='requested', booked_by=? WHERE id=?",
        [userId, slotId],
        (err) => {
            if (err) {
                console.log("DB ERROR:", err);
                return res.status(500).json({ error: "database error" });
            }

            res.json({ message: "request sent" });
        }
    );
});

app.post("/slots/:id/approve", requireLogin, (req, res) => {
    const slotId = req.params.id;

    // 1. Get slot + user email
    con.query(
        `SELECT Slots.*, Users.email 
         FROM Slots 
         JOIN Users ON Slots.booked_by = Users.id
         WHERE Slots.id = ?`,
        [slotId],
        async (err, results) => {
            if (err || results.length === 0) {
                return res.status(500).json({ error: "error fetching slot" });
            }

            const slot = results[0];

            // 2. Update status
            con.query(
                "UPDATE Slots SET status='booked' WHERE id=?",
                [slotId],
                async (err2) => {
                    if (err2) {
                        return res.status(500).json({ error: "update failed" });
                    }

                    // 3. Send email
                    try {
			const formattedDate = new Date(slot.date).toLocaleDateString("en-CA", {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric"
});

			const formattedTime = slot.start_time.slice(0, 5);
                       await transporter.sendMail({
                            from: `"MeetMeMcGill" <meetmemcgill.noreply@gmail.com>`,
                            to: slot.email,
                            subject: "Booking Approved",
                            html: `
                                <h2>Your meeting is confirmed!</h2>
                                <p><strong>Date:</strong> ${formattedDate}</p>
				<p><strong>Time:</strong> ${formattedTime}</p>
                            `
                        });
                    } catch (e) {
                        console.log("EMAIL ERROR:", e);
                    }

                    res.json({ message: "approved + email sent" });
                }
            );
        }
    );
});


app.post("/slots/:id/reject", requireLogin, (req, res) => {
  const slotId = req.params.id;

  con.query(
    "UPDATE Slots SET status='available', booked_by=NULL WHERE id=?",
    [slotId],
    (err) => {
      if (err) {
        console.log("DB ERROR:", err);
        return res.status(500).json({ error: "database error" });
      }

      res.json({ message: "request rejected" });
    }
  );
});


//send to index.html(login page)
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

//start the server
app.listen(PORT);
