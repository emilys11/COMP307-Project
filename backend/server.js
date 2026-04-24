var mysql = require('mysql2');
const PORT = 3000;
const express = require("express");
const path = require("path");
const app = express();
const bcrypt = require("bcrypt");

const nodemailer = require("nodemailer");
const{v4:uuidv4} = require("uuid");
require("dotenv").config();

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

//middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, "../frontend")));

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

            //check if password enter matches the one in table
            const match = await bcrypt.compare(password, results[0].password);

            if (!match) {
                return res.json({message:"wrong password"});
            }

            res.json({message:"login success"});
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


//send to index.html(login page)
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});


//start the server
app.listen(PORT);