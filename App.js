import React, { useEffect, useRef, useState } from "react";
import { StatusBar } from "expo-status-bar";
import {
  View,
  StyleSheet,
  Dimensions,
  Text,
  TouchableWithoutFeedback,
  Image,
  TouchableOpacity,
} from "react-native";
import { Accelerometer } from "expo-sensors";

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");


const PLAYER_W = 64;
const PLAYER_H = 64;
const BULLET_W = 10;
const BULLET_H = 22;
const ENEMY_W = 48;
const ENEMY_H = 48;


const BULLET_SPEED = 18; 
const ENEMY_SPEED_START = 2.5;
const ENEMY_SPAWN_MS = 1200;


function rectsCollide(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export default function App() {
  
  const [playerX, setPlayerX] = useState((SCREEN_W - PLAYER_W) / 2);
  const [bullets, setBullets] = useState([]); 
  const [enemies, setEnemies] = useState([]); 
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const accelRef = useRef({ x: 0, y: 0, z: 0 });

  const lastSpawnRef = useRef(Date.now());
  const enemySpeedRef = useRef(ENEMY_SPEED_START);
  const rafRef = useRef(null);

  
  const assets = {
    player: require("./assets/player.png"),
    enemy: require("./assets/enemy.png"),
    bullet: require("./assets/bullet.png"),
    explosion: require("./assets/explosion.png"),
  };

  
  useEffect(() => {
    Accelerometer.setUpdateInterval(60);
    const sub = Accelerometer.addListener((data) => {
      accelRef.current = data;
    });
    return () => sub.remove();
  }, []);

  
  function fire() {
    if (gameOver) return;
    const id = Date.now() + Math.random();
    const x = playerX + PLAYER_W / 2 - BULLET_W / 2;
    const y = SCREEN_H - PLAYER_H - 20 - BULLET_H;
    setBullets((p) => [...p, { id, x, y }]);
  }

  
  function restart() {
    setBullets([]);
    setEnemies([]);
    setScore(0);
    enemySpeedRef.current = ENEMY_SPEED_START;
    lastSpawnRef.current = Date.now();
    setGameOver(false);
  }

 
  useEffect(() => {
    let lastTime = Date.now();

    function loop() {
      const now = Date.now();
      const dt = Math.min(40, now - lastTime); 
      lastTime = now;

     
      const ax = accelRef.current.x || 0;
      
      const sensitivity = 35;
      setPlayerX((prev) => {
        const next = prev + -ax * sensitivity * (dt / 16.67);
        return Math.max(0, Math.min(SCREEN_W - PLAYER_W, next));
      });

      
      if (now - lastSpawnRef.current > ENEMY_SPAWN_MS) {
        lastSpawnRef.current = now;
        const id = now + Math.random();
        const x = Math.random() * (SCREEN_W - ENEMY_W);
        setEnemies((p) => [...p, { id, x, y: -ENEMY_H, vy: enemySpeedRef.current }]);
        
        enemySpeedRef.current = ENEMY_SPEED_START + Math.floor(score / 10) * 0.25;
      }

      
      setBullets((prev) =>
        prev
          .map((b) => ({ ...b, y: b.y - BULLET_SPEED * (dt / 16.67) }))
          .filter((b) => b.y + BULLET_H > 0)
      );

      
      setEnemies((prevEnemies) => {
        const nextEnemies = [];
        const toRemoveEnemyIds = new Set();

        
        setBullets((prevBullets) => {
          
          const bulletsCopy = [...prevBullets];

          for (let e of prevEnemies) {
            const newY = e.y + e.vy * (dt / 16.67);
            const enemyBox = { x: e.x, y: newY, w: ENEMY_W, h: ENEMY_H };

           
            const playerBox = { x: playerX, y: SCREEN_H - PLAYER_H - 20, w: PLAYER_W, h: PLAYER_H };
            if (rectsCollide(enemyBox, playerBox)) {
              
              setGameOver(true);
              return prevBullets; 
            }

            
            let hit = false;
            for (let i = bulletsCopy.length - 1; i >= 0; i--) {
              const bb = bulletsCopy[i];
              const bulletBox = { x: bb.x, y: bb.y, w: BULLET_W, h: BULLET_H };
              if (rectsCollide(bulletBox, enemyBox)) {
                
                bulletsCopy.splice(i, 1);
                hit = true;
                setScore((s) => s + 1);
                break;
              }
            }

            if (!hit) {
              
              if (newY < SCREEN_H + ENEMY_H) {
                nextEnemies.push({ ...e, y: newY });
              }
            }
          }

          return bulletsCopy;
        });

        return nextEnemies;
      });

      
      if (!gameOver) {
        rafRef.current = requestAnimationFrame(loop);
      }
    }

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [gameOver, playerX, score]);

  
  useEffect(() => {
    if (gameOver && rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }
  }, [gameOver]);

  
  return (
    <TouchableWithoutFeedback onPress={fire}>
      <View style={styles.container}>
        <StatusBar style="light" />

        
        <View style={styles.hud} pointerEvents="none">
          <Text style={styles.score}>Score: {score}</Text>
          <Text style={styles.instructions}>Tap screen to shoot · Tilt to move</Text>
        </View>

        
        {enemies.map((e) => (
          <Image
            key={e.id}
            source={assets.enemy}
            style={[styles.enemy, { left: e.x, top: e.y }]}
            resizeMode="contain"
          />
        ))}

        
        {bullets.map((b) => (
          <Image
            key={b.id}
            source={assets.bullet}
            style={[styles.bullet, { left: b.x, top: b.y }]}
            resizeMode="contain"
          />
        ))}

        
        <Image
          source={assets.player}
          style={[styles.player, { left: playerX }]}
          resizeMode="contain"
        />

        
        {gameOver && (
          <View style={styles.overlay}>
            <Text style={styles.gameOverTitle}>GAME OVER</Text>
            <Text style={styles.finalScore}>Final Score: {score}</Text>
            <TouchableOpacity style={styles.button} onPress={restart}>
              <Text style={styles.buttonText}>Restart</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0b0b12",
  },
  hud: {
    position: "absolute",
    top: 36,
    left: 16,
    right: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  score: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  instructions: {
    color: "#ddd",
    fontSize: 12,
  },
  player: {
    position: "absolute",
    width: PLAYER_W,
    height: PLAYER_H,
    bottom: 20,
  },
  bullet: {
    position: "absolute",
    width: BULLET_W,
    height: BULLET_H,
  },
  enemy: {
    position: "absolute",
    width: ENEMY_W,
    height: ENEMY_H,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 9999,
  },
  gameOverTitle: {
    color: "#fff",
    fontSize: 36,
    fontWeight: "800",
    marginBottom: 12,
    zIndex: 10000,
  },
  finalScore: {
    color: "#fff",
    fontSize: 20,
    marginBottom: 24,
    zIndex: 10000,
  },
  button: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    backgroundColor: "#fff",
    borderRadius: 10,
  },
  buttonText: {
    fontWeight: "700",
    fontSize: 16,
  },
});
