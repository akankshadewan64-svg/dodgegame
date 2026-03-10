const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// --- 1. Load the Spaceship Image ---
const shipImg = new Image();
shipImg.src = 'sprites/spaceship.png'; // A clean spaceship sprite

// Wait for the image to load before starting the loop
let isImgLoaded = false;
shipImg.onload = () => {
    isImgLoaded = true;
    gameLoop();
};

// --- 2. Game Variables ---
let score = 0;
let isGameOver = false;
let frameCount = 0;
//let meteors = [];

let shakeTime = 0;
let shakeIntensity = 0;

function startShake(duration, intensity) {
    shakeTime = duration;
    shakeIntensity = intensity;
}

function applyShake() {
    if (shakeTime > 0) {
        const dx = (Math.random() - 0.5) * shakeIntensity;
        const dy = (Math.random() - 0.5) * shakeIntensity;
        ctx.translate(dx, dy);
        shakeTime--;
    }
}

// --- Difficulty Variables ---
let baseSpeed = 1.2;       // Starting minimum speed
let speedRange = 1.5;      // The variation in speed
let difficultyFactor = 0.03; // How much speed increases per point

// --- Background Variables ---
let stars = [];
const numStars = 100;

function initStars() {
    stars = [];
    // A palette of realistic star colors
    const starColors = ["#b2781a", "#519cd1", "#f6f675", "#fdacbb", "#64499c"];
    for (let i = 0; i < numStars; i++) {
        stars.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 2,
            speed: Math.random() * 3 + 0.5, // Distant stars move slower
            // Pick a random color from our palette
            color: starColors[Math.floor(Math.random() * starColors.length)],
            opacity: Math.random() * 0.5 + 0.5 // For a twinkling effect and keep the stars bright enough to see
        });
    }
}

// Call this once at the very top of your script
initStars();

// --- Nebula Variables --- ADDS NEBULA EFFECT
let nebulae = [];

function initNebulae() {
    // Create 3 large colorful gas clouds
    const colors = [
        'rgba(106, 13, 173, 0.15)', // Deep Purple
        'rgba(72, 202, 228, 0.1)',  // Cyan/Blue
        'rgba(233, 69, 96, 0.1)'    // Magenta/Red
    ];

    for (let i = 0; i < 3; i++) {
        nebulae.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            radius: Math.random() * 200 + 150, // Huge clouds
            color: colors[i],
            speed: 0.2 + Math.random() * 0.3 // Extremely slow drift
        });
    }
}

initNebulae();

function drawBackground() {
    // 1. Create a Deep Space/Galaxy Gradient
    let spaceGradient = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, 50, 
        canvas.width / 2, canvas.height / 2, canvas.width
    );
    spaceGradient.addColorStop(0, "#192035"); // Center deep blue
    spaceGradient.addColorStop(1, "#392ac3"); // Outer black-purple
    
    ctx.fillStyle = spaceGradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 3. Draw Moving Nebulae (Gas Clouds)
    nebulae.forEach(n => {
        // Create a soft glowing gradient for the cloud
        let cloudGrad = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.radius);
        cloudGrad.addColorStop(0, n.color);
        cloudGrad.addColorStop(1, 'transparent');

        ctx.fillStyle = cloudGrad;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fill();

        // Drift the nebula down
        n.y += n.speed;
        if (n.y - n.radius > canvas.height) {
            n.y = -n.radius;
            n.x = Math.random() * canvas.width;
        }
    });

    // 4. Move and Draw Stars
    ctx.fillStyle = "white";
    stars.forEach(s => {
        // Draw star with slight glow
        ctx.globalAlpha = s.opacity; 
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        //ctx.fill();
        //ctx.globalAlpha = 1.0;
        // Set the specific color and opacity for this star
        ctx.globalAlpha = s.opacity;
        ctx.fillStyle = s.color;

        // Optional: Add a small glow to the larger stars
        if (s.size > 1.8) {
            ctx.shadowBlur = 5;
            ctx.shadowColor = s.color;
        }else {
            ctx.shadowBlur = 0;
        }

        ctx.fill();
        // Move stars downward
        s.y += s.speed;

        // If star goes off bottom, wrap back to top
        if (s.y > canvas.height) {
            s.y = 0;
            s.x = Math.random() * canvas.width;
        }
    });
    // Reset global alpha and shadow so they don't affect the spaceship or meteors
    ctx.globalAlpha = 1.0;
    ctx.shadowBlur = 0;
}

// --- 5. Player Object (Centered at bottom) ---
const player = {
    width: 150,
    height: 150,
    x: (canvas.width / 2) - 25, 
    y: canvas.height - 120,
    speed: 4, // lower value = slower movement
    dx: 0, // horizontal velocity
    dy: 0 // vertical velocity (add only when player movement is needed UP & DOWN as well)
};

// --- 4. Controls ---
document.addEventListener("keydown", (e) => {
    //Horizontal
    if (e.key === "ArrowLeft") player.dx = -player.speed;
    if (e.key === "ArrowRight") player.dx = player.speed;
    //Vertical
    if (e.key === "ArrowUp") player.dy = -player.speed;
    if (e.key === "ArrowDown") player.dy = player.speed;
    if (e.key === " " && isGameOver) resetGame();
});

document.addEventListener("keyup", (e) => {
    // Stop horizontal movement
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") player.dx = 0;
    // Stop vertical movement
    if (e.key === "ArrowUp" || e.key === "ArrowDown") player.dy = 0;

});

// --- 5. Game Functions ---

//3D Spaceship Movement (Banking): When a ship moves left or right, it should "lean" into the turn. We can simulate this using rotate and scale.
function drawPlayer() {
    ctx.save();
    
    // Calculate tilt based on horizontal velocity (dx)
    // If moving right, tilt positive; if moving left, tilt negative
    let tilt = player.dx * 0.05; 
    let scaleX = 1 - Math.abs(player.dx) * 0.02; // Slights "flattening" effect when turning

    ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
    ctx.rotate(tilt);
    ctx.scale(scaleX, 1); // 3D squashing effect

    // Draw the image centered
    ctx.drawImage(shipImg, -player.width / 2, -player.height / 2, player.width, player.height);
    
    ctx.restore();
}

// --- 1. Meteor Settings ---
let meteors = [];
const meteorSpawnRate = 30; // Lower is faster spawning (every 30 frames)

// --- Updated handleMeteors with Realistic Drawing ---
function handleMeteors() {
    if (frameCount % 30 === 0) {
        const size = Math.random() * 30 + 20; // Random size between 20-50
        const points = [];
        const numPoints = 8; // How many jagged corners the rock has
        
        for (let i = 0; i < numPoints; i++) {
            
            // Give each point a random offset to make it look like a jagged rock
            points.push(Math.random() * 0.4 + 0.8); 
            
        }

        

        meteors.push({
            //x: Math.random() * (canvas.width - size),
            x: Math.random() * canvas.width,
            y: -size,
            //width: size,
            //height: size,
            baseSize: 15,    // Starting size (far away)
            maxSize: 60,     // Ending size (close up)
            speed: baseSpeed + (Math.random() * speedRange) + (score * difficultyFactor),
            points: points, // The "DNA" of this specific rock's shape
            rotation: 0,
            rotationSpeed: (Math.random() - 0.5) * 0.1 // Rocks tumble as they fall
        });
    }

    for (let i = 0; i < meteors.length; i++) {
        let m = meteors[i];
        m.y += m.speed;
        m.rotation += m.rotationSpeed; // Make it spin

        //  Calculate dynamic size based on Y position
        // Map Y (0 to 400) to a scale (baseSize to maxSize)
        let progress = m.y / canvas.height; 
        let currentSize = m.baseSize + (m.maxSize - m.baseSize) * progress;
        
        // Update hit area for collision detection
        m.width = currentSize;
        m.height = currentSize;

        // 3. Draw with the new size
        drawRealisticMeteor(m, currentSize);
        //drawRealisticMeteor(m);

        // --- Collision (Standard AABB) ---
        if (player.x < m.x + m.width && player.x + player.width > m.x &&
            player.y < m.y + m.height && player.y + player.height > m.y) {
            isGameOver = true;
        }

        if (m.y > canvas.height) {
            meteors.splice(i, 1);
            score++;
            i--;
        }
    }
}

function drawRealisticMeteor(m,size) {
    ctx.save();
    ctx.translate(m.x + m.width / 2, m.y + m.height / 2);
    ctx.rotate(m.rotation);

    // 1. Create a 3D-style gradient (Highlight and Shadow)
    let gradient = ctx.createRadialGradient(-5, -5, 0, 0, 0, m.width / 2);
    gradient.addColorStop(0, "#8f8f8f"); // Highlight color
    gradient.addColorStop(1, "#2c3e50"); // Dark shadow color

    ctx.fillStyle = gradient;
    ctx.beginPath();

    // 2. Draw the jagged edges based on the points we saved
    const angleStep = (Math.PI * 2) / m.points.length;
    for (let i = 0; i < m.points.length; i++) {
        const dist = (m.width / 2) * m.points[i];
        const x = Math.cos(i * angleStep) * dist;
        const y = Math.sin(i * angleStep) * dist;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    
    ctx.closePath();
    ctx.fill();

    // 3. Add some "craters" for extra realism
    ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
    ctx.beginPath();
    ctx.arc(m.width/6, m.height/6, m.width/10, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawScore() {
    ctx.fillStyle = "white";
    ctx.font = "20px 'Segoe UI'";
    ctx.fillText(`Meteors Dodged: ${score}`, 15, 30);
}

function showGameOver() {
    ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#e9bc29";
    ctx.textAlign = "center";
    ctx.font = "bold 40px Arial";
    ctx.fillText("GAME OVER!", canvas.width / 2, canvas.height / 2);
    ctx.fillStyle = "white";
    ctx.font = "20px Arial";
    ctx.fillText(`Final Score: ${score}`, canvas.width / 2, canvas.height / 2 + 40);
    ctx.fillText("Refresh the page to play again", canvas.width / 2, canvas.height / 2 + 80);
    ctx.textAlign = "center";
}

function resetGame() {
    score = 0;
    meteors = [];
    player.x = (canvas.width / 2) - 25;
    isGameOver = false;
    frameCount = 0;
    gameLoop();
}

// --- 6. The Loop ---
function gameLoop() {
    if (isGameOver) {
        ctx.save();
        applyShake(); // Final death rattle
        showGameOver();
        ctx.restore();
        return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    ctx.save(); // Save the "normal" state
    applyShake(); // Apply the random translation
    drawBackground();

    // --- Update Position ---
    player.x += player.dx;
    player.y += player.dy;

    // --- Boundary Checks ---
    // Left & Right
    if (player.x < 0) player.x = 0;
    if (player.x + player.width > canvas.width) player.x = canvas.width - player.width;

    // Top & Bottom
    if (player.y < 0) player.y = 0;
    if (player.y + player.height > canvas.height) player.y = canvas.height - player.height;

    drawPlayer();
    handleMeteors();
    
    drawScore();
    ctx.restore(); // Restore back to normal for the next frame

    frameCount++;
    requestAnimationFrame(gameLoop);
}