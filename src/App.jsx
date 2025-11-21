// App.jsx

import { useState, useEffect, useCallback } from "react";
import "./App.css";

// -------------------- CONFIG --------------------
const gridSize = 5;
const maxWrongMoves = 5;

// Replace these with your cat image URLs (5x5 grid)
const normalCats = [
  "1.png",
  "2.png",
  "3.png",
  "4.png",
  "5.png",
  "6.png",
];

// Images 8..11 are reserved for special cats (striped, wrapped, color-bomb, etc.)
const specialImgs = [
  "8.png", // Striped Horizontal
  "7.png", // Striped Vertical
  "10.png", // Wrapped Cat
  "11.png", // Color Bomb
];

const isSpecialImg = (img) => {
  if (!img) return false;
  if (specialImgs.includes(img)) return true;
  return /\/imgs\/(8|7|10|11)\.png$/.test(img);
};

  // Special types mappingimgs
const specialTypes = {
  "8.png": "stripedHorizontal",
  "7.png": "stripedVertical",
  "10.png": "wrapped",
  "11.png": "colorBomb",
};

// randomCat moved outside component so it doesn't use Math.random during render
const randomCat = () => normalCats[Math.floor(Math.random() * normalCats.length)];

// ------------------ HELPERS (moved outside for generateGrid) ------------------
const indexToCoord = (index) => [Math.floor(index / gridSize), index % gridSize];
const coordToIndex = (row, col) => row * gridSize + col;

const findMatches = (gridCopy) => {
  const matches = new Set();

  // horizontal
  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < gridSize - 2; col++) {
      const i1 = coordToIndex(row, col);
      const i2 = coordToIndex(row, col + 1);
      const i3 = coordToIndex(row, col + 2);
      const img1 = gridCopy[i1].img;
      const img2 = gridCopy[i2].img;
      const img3 = gridCopy[i3].img;
      if (img1 === img2 && img2 === img3 && img1) {
        matches.add(i1);
        matches.add(i2);
        matches.add(i3);
      }
    }
  }

  // vertical
  for (let col = 0; col < gridSize; col++) {
    for (let row = 0; row < gridSize - 2; row++) {
      const i1 = coordToIndex(row, col);
      const i2 = coordToIndex(row + 1, col);
      const i3 = coordToIndex(row + 2, col);
      const img1 = gridCopy[i1].img;
      const img2 = gridCopy[i2].img;
      const img3 = gridCopy[i3].img;
      if (img1 === img2 && img2 === img3 && img1) {
        matches.add(i1);
        matches.add(i2);
        matches.add(i3);
      }
    }
  }

  return Array.from(matches);
};

const generateGrid = () => {
  let newGrid;
  do {
    newGrid = Array(gridSize * gridSize)
      .fill(null)
      .map(() => ({ img: randomCat() }));
  } while (findMatches(newGrid).length > 0);
  return newGrid;
};

export default function App() {
  const [grid, setGrid] = useState(() => generateGrid());
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [wrongMoves, setWrongMoves] = useState(0);

  const isAdjacent = (i1, i2) => {
    const [r1, c1] = indexToCoord(i1);
    const [r2, c2] = indexToCoord(i2);
    return (Math.abs(r1 - r2) === 1 && c1 === c2) || (Math.abs(c1 - c2) === 1 && r1 === r2);
  };

  const swap = (i1, i2, gridCopy) => {
    const temp = gridCopy[i1];
    gridCopy[i1] = gridCopy[i2];
    gridCopy[i2] = temp;
  };

  // ------------------ INIT GRID ------------------
  const initGrid = useCallback(() => {
    const newGrid = generateGrid();
    setGrid(newGrid);
    setScore(0);
    setWrongMoves(0);
    setSelected(null);
  }, [setGrid, setScore, setWrongMoves, setSelected]);

  // Group matches into connected components
  const groupMatches = (matches) => {
    const visited = new Set();
    const groups = [];
    matches.forEach(index => {
      if (!visited.has(index)) {
        const group = [];
        const queue = [index];
        while (queue.length > 0) {
          const current = queue.shift();
          if (!visited.has(current) && matches.includes(current)) {
            visited.add(current);
            group.push(current);
            const [r, c] = indexToCoord(current);
            // Add adjacent matches
            [
              coordToIndex(r - 1, c),
              coordToIndex(r + 1, c),
              coordToIndex(r, c - 1),
              coordToIndex(r, c + 1),
            ].forEach(adj => {
              if (adj >= 0 && adj < gridSize * gridSize && matches.includes(adj) && !visited.has(adj)) {
                queue.push(adj);
              }
            });
          }
        }
        if (group.length >= 3) groups.push(group);
      }
    });
    return groups;
  };

  // Determine match shape for special creation
  const getMatchShape = (group) => {
    const rows = new Set();
    const cols = new Set();
    group.forEach(i => {
      const [r, c] = indexToCoord(i);
      rows.add(r);
      cols.add(c);
    });
    const rowCount = rows.size;
    const colCount = cols.size;
    const length = group.length;

    if (length >= 5) return "colorBomb";
    if (length === 4) {
      if (rowCount === 1) return "stripedHorizontal";
      if (colCount === 1) return "stripedVertical";
    }
    // Check for L/T shape (wrapped)
    if (length === 5 && rowCount === 2 && colCount === 2) return "wrapped";
    return null; // No special
  };

  // Create special at the center or first index
  const createSpecial = (group, shape, gridCopy) => {
    const center = group[Math.floor(group.length / 2)];
    if (shape === "stripedHorizontal") {
      gridCopy[center] = { img: "8.png" };
    } else if (shape === "stripedVertical") {
      gridCopy[center] = { img: "7.png" };
    } else if (shape === "wrapped") {
      gridCopy[center] = { img: "10.png" };
    } else if (shape === "colorBomb") {
      gridCopy[center] = { img: "11.png" };
    }
  };

  // Activate special (returns set of cleared indices)
  const activateSpecial = (index, gridCopy) => {
    const img = gridCopy[index].img;
    const type = specialTypes[img];
    const [row, col] = indexToCoord(index);
    let cleared = new Set();

    if (type === "stripedHorizontal") {
      // Clear entire row
      for (let c = 0; c < gridSize; c++) {
        cleared.add(coordToIndex(row, c));
      }
    } else if (type === "stripedVertical") {
      // Clear entire column
      for (let r = 0; r < gridSize; r++) {
        cleared.add(coordToIndex(r, col));
      }
    } else if (type === "wrapped") {
      // Clear 3x3 area
      for (let r = Math.max(0, row - 1); r <= Math.min(gridSize - 1, row + 1); r++) {
        for (let c = Math.max(0, col - 1); c <= Math.min(gridSize - 1, col + 1); c++) {
          cleared.add(coordToIndex(r, c));
        }
      }
    } else if (type === "colorBomb") {
      // Find adjacent normal cat to clear all of that color
      const adjacent = [
        coordToIndex(row - 1, col),
        coordToIndex(row + 1, col),
        coordToIndex(row, col - 1),
        coordToIndex(row, col + 1),
      ].filter(i => i >= 0 && i < gridSize * gridSize && gridCopy[i].img && !isSpecialImg(gridCopy[i].img));
      if (adjacent.length > 0) {
        const targetImg = gridCopy[adjacent[0]].img;
        for (let i = 0; i < gridCopy.length; i++) {
          if (gridCopy[i].img === targetImg) {
            cleared.add(i);
          }
        }
      }
    }

    return cleared;
  };

  // Handle special combos (simplified)
  const handleSpecialCombo = (i1, i2, gridCopy) => {
    const type1 = specialTypes[gridCopy[i1].img];
    const type2 = specialTypes[gridCopy[i2].img];
    let cleared = new Set();

    if ((type1 === "stripedHorizontal" && type2 === "stripedVertical") ||
        (type1 === "stripedVertical" && type2 === "stripedHorizontal")) {
      // Cross clear
      const [r1, c1] = indexToCoord(i1);
      const [r2, c2] = indexToCoord(i2);
      let rowToClear, colToClear;
      if (type1 === "stripedHorizontal") {
        rowToClear = r1;
        colToClear = c2;
      } else {
        rowToClear = r2;
        colToClear = c1;
      }
      for (let r = 0; r < gridSize; r++) cleared.add(coordToIndex(r, colToClear));
      for (let c = 0; c < gridSize; c++) cleared.add(coordToIndex(rowToClear, c));
    } else {
      // Activate both
      const cleared1 = activateSpecial(i1, gridCopy);
      const cleared2 = activateSpecial(i2, gridCopy);
      cleared = new Set([...cleared1, ...cleared2]);
    }

    cleared.forEach(i => {
      gridCopy[i] = { img: null };
    });
    return cleared.size * 10;
  };

  const applyGravity = (gridCopy) => {
    for (let col = 0; col < gridSize; col++) {
      let writeIndex = gridSize - 1;
      for (let row = gridSize - 1; row >= 0; row--) {
        const index = coordToIndex(row, col);
        if (gridCopy[index].img !== null) {
          gridCopy[coordToIndex(writeIndex, col)] = gridCopy[index];
          if (writeIndex !== row) {
            gridCopy[index] = { img: null };
          }
          writeIndex--;
        }
      }
      // Fill top with new cats
      for (let row = 0; row <= writeIndex; row++) {
        gridCopy[coordToIndex(row, col)] = { img: randomCat() };
      }
    }
  };

  const processMatches = (gridCopy) => {
    let totalScore = 0;
    let hasMatches = true;
    while (hasMatches) {
      const matches = findMatches(gridCopy);
      if (matches.length === 0) {
        hasMatches = false;
      } else {
        const groups = groupMatches(matches);
        groups.forEach(group => {
          const specialsInGroup = group.filter(i => isSpecialImg(gridCopy[i].img));
          if (specialsInGroup.length > 1) {
            // Special combo
            totalScore += handleSpecialCombo(specialsInGroup[0], specialsInGroup[1], gridCopy);
          } else if (specialsInGroup.length === 1) {
            // Activate single special
            const cleared = activateSpecial(specialsInGroup[0], gridCopy);
            cleared.forEach(i => {
              gridCopy[i] = { img: null };
            });
            totalScore += cleared.size * 10;
          } else {
            // Normal match, remove and create special
            group.forEach(i => {
              gridCopy[i] = { img: null };
            });
            totalScore += group.length * 10;
            const shape = getMatchShape(group);
            if (shape) createSpecial(group, shape, gridCopy);
          }
        });
        // Apply gravity
        applyGravity(gridCopy);
      }
    }
    return totalScore;
  };

  // ------------------ HANDLE CLICK ------------------
  const handleClick = (i) => {
    if (selected === null) {
      setSelected(i);
    } else {
      if (i === selected) {
        setSelected(null);
        return;
      }
      if (isAdjacent(i, selected)) {
        const gridCopy = [...grid];
        swap(i, selected, gridCopy);

        // Check for special swaps with normal cats
        const img1 = gridCopy[selected].img;
        const img2 = gridCopy[i].img;
        if ((img1 === "11.png" && normalCats.includes(img2)) || (img2 === "11.png" && normalCats.includes(img1))) {
          // Activate color bomb: eliminate all matching normal cats
          const targetImg = img1 === "11.png" ? img2 : img1;
          let cleared = new Set();
          for (let idx = 0; idx < gridCopy.length; idx++) {
            if (gridCopy[idx].img === targetImg) {
              cleared.add(idx);
            }
          }
          cleared.forEach(idx => {
            gridCopy[idx] = { img: null };
          });
          // Remove the color bomb after use
          gridCopy[i] = { img: null };
          applyGravity(gridCopy);
          const additionalScore = cleared.size * 10;
          setGrid(gridCopy);
          setScore((prev) => prev + additionalScore);
          setSelected(null);
          return;
        } else if ((img1 === "8.png" && normalCats.includes(img2)) || (img2 === "8.png" && normalCats.includes(img1))) {
          // Activate striped horizontal: clear entire row
          const [row] = indexToCoord(selected);
          let cleared = new Set();
          for (let c = 0; c < gridSize; c++) {
            cleared.add(coordToIndex(row, c));
          }
          cleared.forEach(idx => {
            gridCopy[idx] = { img: null };
          });
          // Remove the striped horizontal after use
          gridCopy[i] = { img: null };
          applyGravity(gridCopy);
          const additionalScore = cleared.size * 10;
          setGrid(gridCopy);
          setScore((prev) => prev + additionalScore);
          setSelected(null);
          return;
        } else if ((img1 === "7.png" && normalCats.includes(img2)) || (img2 === "7.png" && normalCats.includes(img1))) {
          // Activate striped vertical: clear entire column
          const [, col] = indexToCoord(selected);
          let cleared = new Set();
          for (let r = 0; r < gridSize; r++) {
            cleared.add(coordToIndex(r, col));
          }
          cleared.forEach(idx => {
            gridCopy[idx] = { img: null };
          });
          // Remove the striped vertical after use
          gridCopy[i] = { img: null };
          applyGravity(gridCopy);
          const additionalScore = cleared.size * 10;
          setGrid(gridCopy);
          setScore((prev) => prev + additionalScore);
          setSelected(null);
          return;
        }

        const matches = findMatches(gridCopy);
        if (matches.length === 0) {
          swap(i, selected, gridCopy);
          setGrid(gridCopy);
          setWrongMoves((prev) => prev + 1);
        } else {
          const additionalScore = processMatches(gridCopy);
          setGrid(gridCopy);
          setScore((prev) => prev + additionalScore);
        }
      }
      setSelected(null);
    }
  };

  // initial grid is already set by useState lazy initializer; avoid calling setState synchronously in an effect

  // ------------------ GAME OVER ------------------
    useEffect(() => {
      let timeoutId;
      if (wrongMoves >= maxWrongMoves) {
        alert("Game Over! Max wrong moves reached.");
        // Reset state asynchronously to avoid synchronous setState inside effect
        timeoutId = setTimeout(() => {
          setGrid(generateGrid());
          setScore(0);
          setWrongMoves(0);
          setSelected(null);
        }, 0);
      }
      return () => {
        if (timeoutId) clearTimeout(timeoutId);
      };
    }, [wrongMoves]);

  // ------------------ RENDER ------------------
  return (
    <div className="game-container">
      <div className="scoreboard">
        <h2>Score: {score}</h2>
        <h3>Wrong Moves: {wrongMoves}/{maxWrongMoves}</h3>
        <button onClick={initGrid}>Reset</button>
      </div>
      <div className="grid">
        {grid.map((cell, i) => (
          <div
            key={i}
            className={`cell ${selected === i ? "selected" : ""}`}
            onClick={() => handleClick(i)}
          >
            <img src={`/imgs/${cell.img}`} alt="cat" />
          </div>
        ))}
      </div>
    </div>
  );
}