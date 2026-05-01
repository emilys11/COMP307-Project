// Emily Smelyansky
//logging in
const loginForm = document.getElementById("loginForm");
if (loginForm) {
    //listen when login form is submitted
    loginForm.addEventListener("submit", async (e) => {
        //prevent the page from refreshing when form is submitted
        e.preventDefault();

        //get form input values
        const email = document.getElementById("email").value;
        const password = document.getElementById("password").value;

        try {
            //send login request to backend server node.js
            const res = await fetch(`/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ email, password })
            });

            //convert server response
            const data = await res.json();
            //show message from server
            alert(data.message);

            //if successful, redirect to dashboard
            if (data.message === "login success") {
                sessionStorage.setItem("userId", data.user.id);
                sessionStorage.setItem("userType", data.user.type);
                sessionStorage.setItem("userEmail", data.user.email);


                //check if we had an invite link that is meant to redirect
                const redirect = sessionStorage.getItem("redirectToBooking");
                sessionStorage.removeItem("redirectToBooking");

                window.location.href = redirect || "dashboard.html";
            }

        } catch (err) {
            alert(data.message);
        }
    });
}




//registering
const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const id = document.getElementById("regID").value;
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
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id, email, password })
            });

            const data = await res.json();
            alert(data.message);

            //redirect to login page if successful
            if (data.message.includes("success")) {
                window.location.href = "index.html";
            }

        } catch (err) {
            alert("Cannot connect to server during this time");
        }
    });
}
