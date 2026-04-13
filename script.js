// Scene setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, 800 / 600, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gameCanvas'), antialias: true });
renderer.setSize(800, 600);
renderer.setClearColor(0x87CEEB);

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
scene.add(ambientLight);
const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(0, 1, 0.5);
scene.add(directionalLight);

// Game elements
let playerCar, road, obstacles = [], laneMarkings = [], powerUps = [], trees = [];
let playerBox; 
let playerBoxHelper; 
let obstacleBoxes = []; 
let obstacleBoxHelpers = []; 
let gameSpeed = 0.2;
let score = 0;
let distance = 0; 
let gameStarted = false;

// Power-up state
let activePowerUp = { type: 'none', timer: 0 };
let shieldAura;

// UI elements
const scoreElement = document.getElementById('score');
const distanceElement = document.getElementById('distance');
const powerupElement = document.getElementById('powerup');
const startScreen = document.getElementById('start-screen');
const startButton = document.getElementById('start-button');

function createCar() {
    playerCar = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 2), new THREE.MeshPhongMaterial({ color: 0xff0000 }));
    playerCar.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 1), new THREE.MeshPhongMaterial({ color: 0xcccccc }));
    cabin.position.set(0, 0.45, -0.2);
    playerCar.add(cabin);
    const wheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 16);
    const wheelMat = new THREE.MeshPhongMaterial({ color: 0x222222 });
    const wheelPos = [{ x: -0.5, z: 0.7 }, { x: 0.5, z: 0.7 }, { x: -0.5, z: -0.7 }, { x: 0.5, z: -0.7 }];
    wheelPos.forEach(p => {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(p.x, -0.15, p.z);
        playerCar.add(wheel);
    });
    playerCar.position.set(0, 0.4, 3);
    scene.add(playerCar);

    // Initialize playerBox and Helper
    playerBox = new THREE.Box3().setFromObject(playerCar);
    playerBoxHelper = new THREE.Box3Helper(playerBox, 0x00ff00);
    scene.add(playerBoxHelper);
}

function createEnemyCar() {
    const enemyCar = new THREE.Group();
    const colors = [0x0000ff, 0x00ff00, 0xffff00, 0x6a0dad];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    const body = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 2), new THREE.MeshPhongMaterial({ color: randomColor }));
    enemyCar.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 1), new THREE.MeshPhongMaterial({ color: 0xcccccc }));
    cabin.position.set(0, 0.45, -0.2);
    enemyCar.add(cabin);
    const wheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 16);
    const wheelMat = new THREE.MeshPhongMaterial({ color: 0x222222 });
    const wheelPos = [{ x: -0.5, z: 0.7 }, { x: 0.5, z: 0.7 }, { x: -0.5, z: -0.7 }, { x: 0.5, z: -0.7 }];
    wheelPos.forEach(p => {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(p.x, -0.15, p.z);
        enemyCar.add(wheel);
    });
    enemyCar.position.y = 0.4;
    return enemyCar;
}

function createObstacle() {
    const obstacle = createEnemyCar();
    obstacle.position.x = (Math.random() - 0.5) * 8;
    obstacle.position.z = -100 - Math.random() * 100;
    
    obstacles.push(obstacle);
    scene.add(obstacle);

    // Add obstacle hitbox helper
    const obstacleBox = new THREE.Box3().setFromObject(obstacle);
    obstacleBoxes.push(obstacleBox);
    const obstacleHelper = new THREE.Box3Helper(obstacleBox, 0xff0000);
    scene.add(obstacleHelper);
    obstacleBoxHelpers.push(obstacleHelper);
}

function createRoad() {
    const roadGeo = new THREE.PlaneGeometry(10, 1000);
    const roadMat = new THREE.MeshPhongMaterial({ color: 0x333333 });
    road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.z = -450;
    scene.add(road);
}

function createLaneMarkings() {
    const markGeo = new THREE.PlaneGeometry(0.3, 4);
    const markMat = new THREE.MeshPhongMaterial({ color: 0xffffff });
    for (let i = 0; i < 50; i++) {
        const marking = new THREE.Mesh(markGeo, markMat);
        marking.rotation.x = -Math.PI / 2;
        marking.position.set(0, 0.01, i * -10);
        laneMarkings.push(marking);
        scene.add(marking);
    }
}

function createPowerUp() {
    const types = ['shield', 'clear', 'ram'];
    const type = types[Math.floor(Math.random() * types.length)];
    const colors = { shield: 0x00ffff, clear: 0xffff00, ram: 0xff4500 };
    const powerUpGeo = new THREE.SphereGeometry(0.4, 16, 16);
    const powerUpMat = new THREE.MeshBasicMaterial({ color: colors[type], transparent: true, opacity: 0.8 });
    const powerUp = new THREE.Mesh(powerUpGeo, powerUpMat);
    powerUp.userData.type = type;
    powerUp.position.x = (Math.random() - 0.5) * 8;
    powerUp.position.z = -100 - Math.random() * 100;
    powerUp.position.y = 0.5;
    powerUps.push(powerUp);
    scene.add(powerUp);
}

function createTree() {
    const tree = new THREE.Group();
    const trunkGeo = new THREE.CylinderGeometry(0.3, 0.3, 2, 8);
    const trunkMat = new THREE.MeshPhongMaterial({ color: 0x8B4513 });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1;
    tree.add(trunk);
    const leavesGeo = new THREE.ConeGeometry(1, 2, 8);
    const leavesMat = new THREE.MeshPhongMaterial({ color: 0x228B22 });
    const leaves = new THREE.Mesh(leavesGeo, leavesMat);
    leaves.position.y = 2.5;
    tree.add(leaves);
    const side = Math.random() < 0.5 ? -1 : 1;
    tree.position.x = side * (6 + Math.random() * 4);
    tree.position.z = -100 - Math.random() * 500;
    tree.position.y = 0;
    trees.push(tree);
    scene.add(tree);
}

function createShieldAura() {
    const auraGeo = new THREE.SphereGeometry(1.5, 32, 32);
    const auraMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.3 });
    shieldAura = new THREE.Mesh(auraGeo, auraMat);
    shieldAura.visible = false;
    scene.add(shieldAura);
}

const keys = {};
document.addEventListener('keydown', (e) => keys[e.key] = true);
document.addEventListener('keyup', (e) => keys[e.key] = false);

function handleControls() {
    if (keys['ArrowLeft'] && playerCar.position.x > -4) playerCar.position.x -= 0.15;
    if (keys['ArrowRight'] && playerCar.position.x < 4) playerCar.position.x += 0.15;
}

function resetGame() {
    obstacles.forEach(o => scene.remove(o));
    powerUps.forEach(p => scene.remove(p));
    trees.forEach(t => scene.remove(t));
    obstacleBoxHelpers.forEach(h => scene.remove(h));
    obstacles = [];
    powerUps = [];
    trees = [];
    obstacleBoxes = [];
    obstacleBoxHelpers = [];
    score = 0;
    distance = 0;
    gameSpeed = 0.2;
    playerCar.position.x = 0;
    activePowerUp = { type: 'none', timer: 0 };
    scoreElement.innerText = 0;
    distanceElement.innerText = 0;
    powerupElement.innerText = 'None';
    if (shieldAura) shieldAura.visible = false; // Ensure shield is hidden on reset
    for (const key in keys) {
        keys[key] = false;
    }
}

function activatePowerUp(type) {
    activePowerUp = { type, timer: 180 };
    if (type === 'shield') {
        shieldAura.visible = true;
    } else if (type === 'clear') {
        obstacles.forEach((o, index) => {
            scene.remove(o);
            scene.remove(obstacleBoxHelpers[index]);
        });
        obstacles = [];
        obstacleBoxes = [];
        obstacleBoxHelpers = [];
    } else if (type === 'ram') {
        playerCar.children[0].material.color.set(0x00ff00);
    }
}

function animate() {
    if (!gameStarted) return;
    requestAnimationFrame(animate);
    
    handleControls();

    // Player update
    playerCar.updateMatrixWorld(true);
    playerBox.setFromObject(playerCar);
    
    // Sync shield aura position with player car
    if (shieldAura) {
        shieldAura.position.copy(playerCar.position);
    }

    // Obstacles update
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obstacle = obstacles[i];
        obstacle.position.z += gameSpeed;
        
        obstacle.updateMatrixWorld(true);
        obstacleBoxes[i].setFromObject(obstacle);

        if (playerBox.intersectsBox(obstacleBoxes[i])) {
            if (activePowerUp.type === 'shield') continue;
            if (activePowerUp.type === 'ram') {
                scene.remove(obstacle);
                scene.remove(obstacleBoxHelpers[i]);
                obstacles.splice(i, 1);
                obstacleBoxes.splice(i, 1);
                obstacleBoxHelpers.splice(i, 1);
                score += 2;
                continue;
            }
            alert(`Game Over! Your score: ${score}`);
            resetGame();
            gameStarted = false;
            startScreen.style.display = 'flex';
            return;
        }

        if (obstacle.position.z > 5) {
            scene.remove(obstacle);
            scene.remove(obstacleBoxHelpers[i]);
            obstacles.splice(i, 1);
            obstacleBoxes.splice(i, 1);
            obstacleBoxHelpers.splice(i, 1);
            score++;
        }
    }

    // Other updates (Power-ups, Trees, Lane Markings)
    for (let i = powerUps.length - 1; i >= 0; i--) {
        const p = powerUps[i];
        p.position.z += gameSpeed;
        const powerUpBox = new THREE.Box3().setFromObject(p);
        if (playerBox.intersectsBox(powerUpBox)) {
            activatePowerUp(p.userData.type);
            scene.remove(p);
            powerUps.splice(i, 1);
        } else if (p.position.z > 5) {
            scene.remove(p);
            powerUps.splice(i, 1);
        }
    }

    trees.forEach((t, i) => {
        t.position.z += gameSpeed;
        if (t.position.z > 5) {
            t.position.z -= 500;
        }
    });

    laneMarkings.forEach(marking => {
        marking.position.z += gameSpeed;
        if (marking.position.z > 5) marking.position.z -= 500;
    });

    if (activePowerUp.timer > 0) {
        activePowerUp.timer--;
        const remaining = (activePowerUp.timer / 60).toFixed(1);
        powerupElement.innerText = `${activePowerUp.type.toUpperCase()} (${remaining}s)`;
        if (activePowerUp.timer <= 0) {
            if (activePowerUp.type === 'shield') shieldAura.visible = false;
            if (activePowerUp.type === 'ram') playerCar.children[0].material.color.set(0xff0000);
            activePowerUp.type = 'none';
            powerupElement.innerText = 'None';
        }
    }

    if (activePowerUp.type !== 'clear' && Math.random() < 0.015 && obstacles.length < 10) {
        createObstacle();
    }
    if (Math.random() < 0.005 && powerUps.length < 2 && activePowerUp.type === 'none') {
        createPowerUp();
    }

    gameSpeed += 0.0001;
    distance += gameSpeed * 10;
    scoreElement.innerText = score;
    distanceElement.innerText = Math.floor(distance);

    renderer.render(scene, camera);
}

function startGame() {
    gameStarted = true;
    startScreen.style.display = 'none';
    resetGame();
    // Trees initialization
    for (let i = 0; i < 50; i++) {
        createTree();
    }
    animate();
}

// Global setup
createCar();
createRoad();
createLaneMarkings();
createShieldAura();
camera.position.set(0, 2, 5);
camera.rotation.x = -0.2;

startButton.addEventListener('click', startGame);