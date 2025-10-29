const loginForm = document.getElementById("loginForm");
const passwordInput = document.getElementById("password");
const errorMsg = document.getElementById("error-msg");

// For demonstration, hardcoded password
const CORRECT_PASSWORD = "password123";

loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const enteredPassword = passwordInput.value.trim();

  if (enteredPassword === CORRECT_PASSWORD) {
    errorMsg.textContent = "";
    // Simulate successful login - replace with your OS logic
    alert("Login successful!");
    window.open("index.html")
  } else {
    errorMsg.textContent = "Incorrect password. Please try again.";
    passwordInput.value = "";
    passwordInput.focus();
  }
});