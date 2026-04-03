// collision.js — Collision Detection for Bullets & Walls

// Define game map boundaries/walls
const MAP_WALLS = [
  // Perimeter walls (outer boundaries)
  { type: 'wall', x1: -50, z1: -50, x2: 50, z2: -50, height: 3, name: 'North Wall' }, // North
  { type: 'wall', x1: 50, z1: -50, x2: 50, z2: 50, height: 3, name: 'East Wall' },   // East
  { type: 'wall', x1: 50, z1: 50, x2: -50, z2: 50, height: 3, name: 'South Wall' },  // South
  { type: 'wall', x1: -50, z1: 50, x2: -50, z2: -50, height: 3, name: 'West Wall' }, // West

  // Interior obstacles (creates cover areas)
  { type: 'wall', x1: -30, z1: -20, x2: -20, z2: -20, height: 2, name: 'Center Obstacle 1' },
  { type: 'wall', x1: -20, z1: -20, x2: -20, z2: 10, height: 2, name: 'Center Obstacle 2' },
  { type: 'wall', x1: 20, z1: 20, x2: 30, z2: 20, height: 2, name: 'Center Obstacle 3' },
  { type: 'wall', x1: 30, z1: 20, x2: 30, z2: -10, height: 2, name: 'Center Obstacle 4' },
  { type: 'wall', x1: 0, z1: 0, x2: 10, z2: 10, height: 1.5, name: 'Platform' },
];

// Wall collision data structure
class Wall {
  constructor(x1, z1, x2, z2, height = 3) {
    this.x1 = x1;
    this.z1 = z1;
    this.x2 = x2;
    this.z2 = z2;
    this.height = height;

    // Calculate wall normal (for reflection)
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.sqrt(dx * dx + dz * dz);
    this.normalX = -dz / len;
    this.normalZ = dx / len;
  }

  // Check if bullet hits this wall
  intersectsLineSegment(startPos, endPos) {
    return this.lineSegmentIntersect(
      startPos.x, startPos.z,
      endPos.x, endPos.z,
      this.x1, this.z1,
      this.x2, this.z2
    );
  }

  // Line segment intersection (2D)
  lineSegmentIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
    const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
    if (Math.abs(denom) < 1e-10) return null; // Parallel

    const s = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
    const t = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / denom;

    if (s >= 0 && s <= 1 && t >= 0 && t <= 1) {
      return {
        x: x1 + s * (x2 - x1),
        z: y1 + s * (y2 - y1),
        t: s, // intersection parameter for bullet
      };
    }
    return null;
  }

  // Check if point is above/below wall height
  isPointInWall(x, y, z) {
    // Check if x,z is within wall bounds
    const minX = Math.min(this.x1, this.x2);
    const maxX = Math.max(this.x1, this.x2);
    const minZ = Math.min(this.z1, this.z2);
    const maxZ = Math.max(this.z1, this.z2);

    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ && y >= 0 && y <= this.height) {
      return true;
    }
    return false;
  }
}

// Bullet collision system
class BulletCollisionSystem {
  constructor() {
    this.walls = MAP_WALLS.map(w => 
      new Wall(w.x1, w.z1, w.x2, w.z2, w.height)
    );
  }

  // Check if bullet hits any wall
  checkBulletWallCollision(startPos, endPos) {
    for (const wall of this.walls) {
      const intersection = wall.intersectsLineSegment(startPos, endPos);
      if (intersection) {
        return {
          hit: true,
          wall,
          intersection,
          distance: Math.sqrt(
            Math.pow(intersection.x - startPos.x, 2) + 
            Math.pow(intersection.z - startPos.z, 2)
          ),
        };
      }
    }
    return { hit: false };
  }

  // Check if bullet can pass through (blocked by wall)
  isBulletBlocked(startPos, endPos) {
    const collision = this.checkBulletWallCollision(startPos, endPos);
    
    // Check if collision point is between start and end
    if (collision.hit) {
      const bulletTrajectoryDistance = Math.sqrt(
        Math.pow(endPos.x - startPos.x, 2) + 
        Math.pow(endPos.z - startPos.z, 2)
      );
      
      // If collision is before bullet reaches target, bullet is blocked
      if (collision.distance < bulletTrajectoryDistance) {
        return {
          blocked: true,
          blockPoint: collision.intersection,
          wall: collision.wall,
        };
      }
    }

    return { blocked: false };
  }

  // Get all walls (for client to render)
  getWalls() {
    return MAP_WALLS;
  }

  // Check if position is inside map bounds
  isInBounds(x, z) {
    return x >= -50 && x <= 50 && z >= -50 && z <= 50;
  }

  // Get closest wall to player
  getClosestWall(playerPos) {
    let closestWall = null;
    let minDistance = Infinity;

    for (let i = 0; i < this.walls.length; i++) {
      const wall = this.walls[i];
      const distance = this.distanceToWall(playerPos, wall);
      
      if (distance < minDistance) {
        minDistance = distance;
        closestWall = { wall, distance, index: i };
      }
    }

    return closestWall;
  }

  // Calculate distance from point to wall
  distanceToWall(point, wall) {
    const dx = wall.x2 - wall.x1;
    const dz = wall.z2 - wall.z1;
    const len2 = dx * dx + dz * dz;

    if (len2 === 0) {
      return Math.sqrt(
        Math.pow(point.x - wall.x1, 2) + 
        Math.pow(point.z - wall.z1, 2)
      );
    }

    let t = ((point.x - wall.x1) * dx + (point.z - wall.z1) * dz) / len2;
    t = Math.max(0, Math.min(1, t));

    const closestX = wall.x1 + t * dx;
    const closestZ = wall.z1 + t * dz;

    return Math.sqrt(
      Math.pow(point.x - closestX, 2) + 
      Math.pow(point.z - closestZ, 2)
    );
  }

  // Get spawn position away from walls
  getSafeSpawnPosition(minDistanceFromWall = 5) {
    let validPosition = false;
    let attempts = 0;
    let spawnPos = { x: 0, y: 1.7, z: 0 };

    while (!validPosition && attempts < 50) {
      spawnPos = {
        x: (Math.random() - 0.5) * 80,
        y: 1.7,
        z: (Math.random() - 0.5) * 80,
      };

      // Check if position is safe from all walls
      validPosition = true;
      for (const wall of this.walls) {
        const dist = this.distanceToWall(spawnPos, wall);
        if (dist < minDistanceFromWall) {
          validPosition = false;
          break;
        }
      }

      attempts++;
    }

    return spawnPos;
  }
}

module.exports = {
  BulletCollisionSystem,
  Wall,
  MAP_WALLS,
};
