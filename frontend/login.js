//logging in
const loginForm = document.getElementById("loginForm");

//listen when login form is submitted
loginForm.addEventListener("submit", async (e) => 
{
    //prevent the page from refreshing when form is submitted
    e.preventDefault();

    //get form input values
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    try {
        //send login request to backend server node.js
        const res = await fetch(`/login`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({ email, password })});

        //convert server response
        const data = await res.json();
        //show message from server
        alert(data.message);
        
        //if successful, redirect to either dashboards
        if (data.message === "Login successful") {
            //prof email sends to prof dashboard
            if (email.endsWith("@mcgill.ca")) {
                window.location.href = "dashboardprof.html";
            } 
            //student email sends to student dashboard
            else if (email.endsWith("@mail.mcgill.ca")) {
                window.location.href = "dashboardstudent.html";
            } 
            else {
                alert("Invalid");
            }
        }

    } catch (err) {
        alert("Cannot connect to server during this time");
    }
});



//registering
const registerForm = document.getElementById("registerForm");


registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("regEmail").value;
    const password = document.getElementById("regPassword").value;
    const confirm = document.getElementById("confirmPassword").value;

    //confirm password
    if (password !== confirm) {
        alert("Passwords do not match. Re-enter your password");
        return;
    }

    try {
        const res = await fetch("/register", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({ email, password })});

        const data = await res.json();
        alert(data.message);

        //redirect to login page if successful
        if (data.message === "Registered successfully") {
            window.location.href = "index.html";
        }

    } catch (err) {
        alert("Cannot connect to server during this time");
    }
});