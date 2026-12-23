import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextProps,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import {
  Difficulty,
  Puzzle,
  findHint,
  generatePuzzle,
} from './src/engine';
import { Robot, XMark } from './src/Robot';
import { SaveData, defaultSave, loadSave, storeSave } from './src/storage';
import { Theme, darkTheme, lightTheme } from './src/theme';
import {
  Bob,
  Confetti,
  JellyHeart,
  JellyPop,
  JellyPressable,
  PopIn,
  PulseOnChange,
  ScreenIn,
  WaveBounce,
} from './src/jelly';

// Cap system font scaling so big accessibility fonts never break the board
// layout (lesson learned from the TAJ LABS Android font issue).
function T(props: TextProps) {
  return <Text maxFontSizeMultiplier={1.15} {...props} />;
}

const DIFF_META: Record<
  Difficulty,
  { label: string; sub: string; base: number }
> = {
  easy: { label: 'Easy', sub: '6 × 6 board · warm-up circuits', base: 600 },
  medium: { label: 'Medium', sub: '7 × 7 / 8 × 8 board · real thinking', base: 1000 },
  hard: { label: 'Hard', sub: '9 × 9 board · signal-master mode', base: 1600 },
};

type Screen = 'home' | 'game';
type Status = 'playing' | 'won' | 'lost';
type Mode = 'mark' | 'robot';

interface Snapshot {
  placed: number[];
  marks: boolean[][];
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function App() {
  const systemDark = useColorScheme() === 'dark';
  const [save, setSave] = useState<SaveData>(defaultSave);
  const [loaded, setLoaded] = useState(false);
  const dark = save.dark ?? systemDark;
  const theme = dark ? darkTheme : lightTheme;

  const [screen, setScreen] = useState<Screen>('home');
  const [showHowTo, setShowHowTo] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [generating, setGenerating] = useState(false);
  const [placed, setPlaced] = useState<number[]>([]);
  const [marks, setMarks] = useState<boolean[][]>([]);
  const [hearts, setHearts] = useState(3);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [status, setStatus] = useState<Status>('playing');
  const [mode, setMode] = useState<Mode>('mark');
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [banner, setBanner] = useState<string | null>(null);
  const [hintCell, setHintCell] = useState<[number, number] | null>(null);
  const [errorCell, setErrorCell] = useState<[number, number] | null>(null);
  const [reveal, setReveal] = useState(false);

  const gameIdRef = useRef(0);
  const statsRecordedRef = useRef(-1);
  const lastTapRef = useRef<{ key: string; time: number }>({ key: '', time: 0 });
  const shake = useRef(new Animated.Value(0)).current;
  const hintPulse = useRef(new Animated.Value(0.25)).current;
  const pop = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    loadSave().then((s) => {
      setSave(s);
      setLoaded(true);
    });
  }, []);

  const persist = useCallback((next: SaveData) => {
    setSave(next);
    void storeSave(next);
  }, []);

  // timer
  useEffect(() => {
    if (screen !== 'game' || status !== 'playing' || !puzzle) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [screen, status, puzzle]);

  // hint pulse
  useEffect(() => {
    if (!hintCell) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(hintPulse, { toValue: 0.75, duration: 450, useNativeDriver: true }),
        Animated.timing(hintPulse, { toValue: 0.25, duration: 450, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [hintCell, hintPulse]);

  const score = useMemo(() => {
    if (!puzzle) return 0;
    const base = DIFF_META[puzzle.difficulty].base;
    const timePenalty = Math.min(seconds * 2, base * 0.5);
    return Math.max(
      50,
      Math.round(base - timePenalty - mistakes * 120 - hintsUsed * 80 + hearts * 50),
    );
  }, [puzzle, seconds, mistakes, hintsUsed, hearts]);

  const startGame = useCallback((d: Difficulty) => {
    setDifficulty(d);
    setScreen('game');
    setGenerating(true);
    setPuzzle(null);
    setBanner(null);
    setHintCell(null);
    setErrorCell(null);
    setReveal(false);
    // let the loading state paint before the (fast but synchronous) generator runs
    setTimeout(() => {
      const seed = Math.floor(Math.random() * 2 ** 31);
      const p = generatePuzzle(d, seed);
      gameIdRef.current += 1;
      setPuzzle(p);
      setPlaced(new Array(p.size).fill(-1));
      setMarks(Array.from({ length: p.size }, () => new Array(p.size).fill(false)));
      setHearts(3);
      setMistakes(0);
      setHintsUsed(0);
      setSeconds(0);
      setStatus('playing');
      setHistory([]);
      setMode('mark');
      setGenerating(false);
    }, 60);
  }, []);

  const resetBoard = useCallback(() => {
    if (!puzzle) return;
    gameIdRef.current += 1;
    setPlaced(new Array(puzzle.size).fill(-1));
    setMarks(Array.from({ length: puzzle.size }, () => new Array(puzzle.size).fill(false)));
    setHearts(3);
    setMistakes(0);
    setHintsUsed(0);
    setSeconds(0);
    setStatus('playing');
    setHistory([]);
    setBanner(null);
    setHintCell(null);
    setErrorCell(null);
    setReveal(false);
  }, [puzzle]);

  const recordResult = useCallback(
    (won: boolean, finalScore: number, timeSec: number) => {
      if (statsRecordedRef.current === gameIdRef.current) return;
      statsRecordedRef.current = gameIdRef.current;
      setSave((prev) => {
        const st = { ...prev.stats[difficulty] };
        st.played += 1;
        if (won) {
          st.won += 1;
          st.streak += 1;
          st.bestStreak = Math.max(st.bestStreak, st.streak);
          st.bestScore = Math.max(st.bestScore, finalScore);
          st.bestTimeSec =
            st.bestTimeSec === null ? timeSec : Math.min(st.bestTimeSec, timeSec);
        } else {
          st.streak = 0;
        }
        const next = { ...prev, stats: { ...prev.stats, [difficulty]: st } };
        void storeSave(next);
        return next;
      });
    },
    [difficulty],
  );

  const pushHistory = useCallback(() => {
    setHistory((h) => [
      ...h.slice(-60),
      { placed: [...placed], marks: marks.map((row) => [...row]) },
    ]);
  }, [placed, marks]);

  const doShake = useCallback(() => {
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: 1, duration: 55, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -1, duration: 55, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 1, duration: 55, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 55, useNativeDriver: true }),
    ]).start();
  }, [shake]);

  const placeRobot = useCallback(
    (row: number, col: number) => {
      if (!puzzle || status !== 'playing') return;
      const n = puzzle.size;

      // Obvious clash with an already-placed robot: warn, never punish.
      for (let r = 0; r < n; r++) {
        const c = placed[r];
        if (c < 0 || r === row) continue;
        if (c === col) {
          setBanner('That column already has a robot — signals would jam.');
          doShake();
          return;
        }
        if (puzzle.zones[r][c] === puzzle.zones[row][col]) {
          setBanner('That zone already has its robot.');
          doShake();
          return;
        }
        if (Math.abs(r - row) <= 1 && Math.abs(c - col) <= 1) {
          setBanner('Too close! Robots cannot touch, even diagonally.');
          doShake();
          return;
        }
      }
      if (placed[row] >= 0) {
        setBanner('That row already has a robot. Tap it to pick it up first.');
        doShake();
        return;
      }

      if (puzzle.solution[row] !== col) {
        // Fair mistake: contradicts the puzzle's unique solution.
        const nextHearts = hearts - 1;
        setHearts(nextHearts);
        setMistakes((m) => m + 1);
        setErrorCell([row, col]);
        doShake();
        setBanner(
          nextHearts > 0
            ? `Signal jam! That spot breaks the logic. ${nextHearts} ${nextHearts === 1 ? 'heart' : 'hearts'} left.`
            : 'Signal jam! That was the last heart.',
        );
        setTimeout(() => setErrorCell(null), 900);
        if (nextHearts <= 0) {
          setStatus('lost');
          recordResult(false, 0, seconds);
        }
        return;
      }

      pushHistory();
      const nextPlaced = [...placed];
      nextPlaced[row] = col;
      const nextMarks = marks.map((r) => [...r]);
      nextMarks[row][col] = false;
      if (save.autoMark) {
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            if (nextPlaced[i] === j) continue;
            if (
              i === row ||
              j === col ||
              puzzle.zones[i][j] === puzzle.zones[row][col] ||
              (Math.abs(i - row) <= 1 && Math.abs(j - col) <= 1)
            ) {
              if (nextPlaced[i] === -1) nextMarks[i][j] = true;
            }
          }
      }
      setPlaced(nextPlaced);
      setMarks(nextMarks);
      setBanner(null);
      if (hintCell && hintCell[0] === row && hintCell[1] === col) setHintCell(null);
      pop.setValue(0.6);
      Animated.spring(pop, { toValue: 1, friction: 5, useNativeDriver: true }).start();

      if (nextPlaced.every((c) => c >= 0)) {
        setStatus('won');
        recordResult(true, score, seconds);
      }
    },
    [puzzle, status, placed, marks, hearts, seconds, score, save.autoMark, hintCell, pushHistory, doShake, recordResult, pop],
  );

  const onCellPress = useCallback(
    (row: number, col: number) => {
      if (!puzzle || status !== 'playing') return;
      const key = `${row},${col}`;
      const now = Date.now();
      const isDouble =
        lastTapRef.current.key === key && now - lastTapRef.current.time < 320;
      lastTapRef.current = { key, time: now };

      if (placed[row] === col) {
        // pick the robot back up
        pushHistory();
        const next = [...placed];
        next[row] = -1;
        setPlaced(next);
        return;
      }
      if (isDouble || mode === 'robot') {
        placeRobot(row, col);
        return;
      }
      // mark mode: toggle X
      pushHistory();
      const nextMarks = marks.map((r) => [...r]);
      nextMarks[row][col] = !nextMarks[row][col];
      setMarks(nextMarks);
    },
    [puzzle, status, placed, marks, mode, placeRobot, pushHistory],
  );

  const undo = useCallback(() => {
    setHistory((h) => {
      const last = h[h.length - 1];
      if (!last) return h;
      setPlaced(last.placed);
      setMarks(last.marks);
      return h.slice(0, -1);
    });
    setBanner(null);
  }, []);

  const useHint = useCallback(() => {
    if (!puzzle || status !== 'playing') return;
    const hint = findHint(puzzle, placed, marks);
    if (!hint) return;
    setHintsUsed((h) => h + 1);
    setHintCell([hint.row, hint.col]);
    setBanner(hint.message);
  }, [puzzle, status, placed, marks]);

  if (!loaded) {
    return (
      <LinearGradient colors={theme.bg} style={styles.fill}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.accent} />
        </View>
      </LinearGradient>
    );
  }

  return (
    <SafeAreaProvider>
      <LinearGradient colors={theme.bg} style={styles.fill}>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <SafeAreaView style={styles.fill}>
          <ScreenIn key={screen}>
          {screen === 'home' ? (
            <HomeScreen
              theme={theme}
              save={save}
              dark={dark}
              onPlay={startGame}
              onHowTo={() => setShowHowTo(true)}
              onToggleTheme={() => persist({ ...save, dark: !dark })}
              onToggleAutoMark={() => persist({ ...save, autoMark: !save.autoMark })}
            />
          ) : (
            <GameScreen
              theme={theme}
              difficulty={difficulty}
              puzzle={puzzle}
              generating={generating}
              placed={placed}
              marks={marks}
              hearts={hearts}
              seconds={seconds}
              score={score}
              status={status}
              mode={mode}
              banner={banner}
              hintCell={hintCell}
              hintPulse={hintPulse}
              errorCell={errorCell}
              reveal={reveal}
              shake={shake}
              pop={pop}
              canUndo={history.length > 0}
              onCellPress={onCellPress}
              onMode={setMode}
              onUndo={undo}
              onHint={useHint}
              onRestart={resetBoard}
              onNew={() => startGame(difficulty)}
              onHome={() => setScreen('home')}
              onHowTo={() => setShowHowTo(true)}
              onReveal={() => setReveal(true)}
            />
          )}
          </ScreenIn>
          <Confetti active={screen === 'game' && status === 'won'} />
          {showHowTo && (
            <HowToOverlay theme={theme} onClose={() => setShowHowTo(false)} />
          )}
        </SafeAreaView>
      </LinearGradient>
    </SafeAreaProvider>
  );
}

// ---------------- Home ----------------
function HomeScreen(props: {
  theme: Theme;
  save: SaveData;
  dark: boolean;
  onPlay: (d: Difficulty) => void;
  onHowTo: () => void;
  onToggleTheme: () => void;
  onToggleAutoMark: () => void;
}) {
  const { theme, save } = props;
  const totalWon = (Object.keys(save.stats) as Difficulty[]).reduce(
    (a, d) => a + save.stats[d].won,
    0,
  );
  return (
    <ScrollView contentContainerStyle={styles.homeContent} showsVerticalScrollIndicator={false}>
      <View style={styles.heroRow}>
        <Bob><Robot size={86} theme={theme} /></Bob>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <T style={[styles.title, { color: theme.text }]}>Roboku</T>
          <T style={[styles.tagline, { color: theme.muted }]}>
            Robot + Sudoku. One robot per zone — keep their signals apart.
          </T>
        </View>
      </View>

      {(Object.keys(DIFF_META) as Difficulty[]).map((d, idx) => {
        const st = save.stats[d];
        return (
          <PopIn key={d} delay={idx * 90}>
          <JellyPressable
            onPress={() => props.onPlay(d)}
            style={[
              styles.glass,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={styles.diffRow}>
              <View style={{ flex: 1 }}>
                <T style={[styles.diffLabel, { color: theme.text }]}>{DIFF_META[d].label}</T>
                <T style={[styles.diffSub, { color: theme.muted }]}>{DIFF_META[d].sub}</T>
                <T style={[styles.diffStats, { color: theme.muted }]}>
                  {st.played === 0
                    ? 'No games yet — fresh puzzle every time'
                    : `Won ${st.won}/${st.played}` +
                      (st.bestTimeSec !== null ? ` · best ${fmtTime(st.bestTimeSec)}` : '') +
                      (st.streak > 1 ? ` · streak ${st.streak}` : '')}
                </T>
              </View>
              <View style={[styles.playPill, { backgroundColor: theme.accent }]}>
                <T style={[styles.playPillText, { color: theme.onAccent }]}>Play</T>
              </View>
            </View>
          </JellyPressable>
          </PopIn>
        );
      })}

      <View style={styles.rowGap}>
        <JellyPressable
          onPress={props.onHowTo}
          style={[styles.glass, styles.halfBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <T style={[styles.btnText, { color: theme.text }]}>How to play</T>
        </JellyPressable>
        <JellyPressable
          onPress={props.onToggleTheme}
          style={[styles.glass, styles.halfBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <T style={[styles.btnText, { color: theme.text }]}>
            {props.dark ? 'Light theme' : 'Dark theme'}
          </T>
        </JellyPressable>
      </View>

      <JellyPressable
        onPress={props.onToggleAutoMark}
        style={[styles.glass, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <View style={styles.diffRow}>
          <View style={{ flex: 1 }}>
            <T style={[styles.btnText, { color: theme.text }]}>Auto-mark X</T>
            <T style={[styles.diffSub, { color: theme.muted }]}>
              Cross out ruled-out cells when you place a robot
            </T>
          </View>
          <T style={[styles.toggleState, { color: save.autoMark ? theme.success : theme.muted }]}>
            {save.autoMark ? 'ON' : 'OFF'}
          </T>
        </View>
      </JellyPressable>

      <T style={[styles.footer, { color: theme.muted }]}>
        {totalWon > 0
          ? `${totalWon} puzzle${totalWon === 1 ? '' : 's'} solved so far. Unlimited fresh boards, fully offline.`
          : 'Unlimited fresh boards, fully offline. A TAJ LABS game.'}
      </T>
    </ScrollView>
  );
}

// ---------------- Game ----------------
function GameScreen(props: {
  theme: Theme;
  difficulty: Difficulty;
  puzzle: Puzzle | null;
  generating: boolean;
  placed: number[];
  marks: boolean[][];
  hearts: number;
  seconds: number;
  score: number;
  status: Status;
  mode: Mode;
  banner: string | null;
  hintCell: [number, number] | null;
  hintPulse: Animated.Value;
  errorCell: [number, number] | null;
  reveal: boolean;
  shake: Animated.Value;
  pop: Animated.Value;
  canUndo: boolean;
  onCellPress: (r: number, c: number) => void;
  onMode: (m: Mode) => void;
  onUndo: () => void;
  onHint: () => void;
  onRestart: () => void;
  onNew: () => void;
  onHome: () => void;
  onHowTo: () => void;
  onReveal: () => void;
}) {
  const { theme, puzzle } = props;
  const { width, height } = useWindowDimensions();
  const boardSize = Math.min(width - 28, height * 0.52, 520);
  const n = puzzle?.size ?? 6;
  const cell = boardSize / n;
  const shakeX = props.shake.interpolate({ inputRange: [-1, 1], outputRange: [-7, 7] });

  return (
    <ScrollView contentContainerStyle={styles.gameContent} showsVerticalScrollIndicator={false}>
      <View style={styles.gameHeader}>
        <JellyPressable onPress={props.onHome} hitSlop={10}>
          <T style={[styles.headerBtn, { color: theme.accent }]}>‹ Home</T>
        </JellyPressable>
        <T style={[styles.gameTitle, { color: theme.text }]}>
          Roboku · {DIFF_META[props.difficulty].label}
          {puzzle ? ` ${puzzle.size}×${puzzle.size}` : ''}
        </T>
        <JellyPressable onPress={props.onHowTo} hitSlop={10}>
          <T style={[styles.headerBtn, { color: theme.accent }]}>Rules</T>
        </JellyPressable>
      </View>

      <View style={[styles.glass, styles.hud, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.hudItem}>
          <T style={[styles.hudLabel, { color: theme.muted }]}>TIME</T>
          <T style={[styles.hudValue, { color: theme.text }]}>{fmtTime(props.seconds)}</T>
        </View>
        <View style={styles.hudItem}>
          <T style={[styles.hudLabel, { color: theme.muted }]}>HEARTS</T>
          <View style={{ flexDirection: 'row', gap: 2, marginTop: 2 }}>
            {[0, 1, 2].map((i) => (
              <JellyHeart key={i} filled={props.hearts > i} color={theme.heart} dimColor={theme.muted} />
            ))}
          </View>
        </View>
        <View style={styles.hudItem}>
          <T style={[styles.hudLabel, { color: theme.muted }]}>ROBOTS</T>
          <PulseOnChange value={props.placed.filter((c) => c >= 0).length}>
            <T style={[styles.hudValue, { color: theme.text }]}>
              {props.placed.filter((c) => c >= 0).length}/{n}
            </T>
          </PulseOnChange>
        </View>
        <View style={styles.hudItem}>
          <T style={[styles.hudLabel, { color: theme.muted }]}>SCORE</T>
          <PulseOnChange value={props.score}>
            <T style={[styles.hudValue, { color: theme.text }]}>{props.score}</T>
          </PulseOnChange>
        </View>
      </View>

      {props.generating || !puzzle ? (
        <View style={[styles.center, { height: boardSize }]}>
          <Bob amount={9} duration={650}><Robot size={72} theme={theme} /></Bob>
          <ActivityIndicator color={theme.accent} style={{ marginTop: 14 }} />
          <T style={[styles.diffSub, { color: theme.muted, marginTop: 10 }]}>
            Building a fresh puzzle with one true solution…
          </T>
        </View>
      ) : (
        <Animated.View
          style={[
            styles.boardFrame,
            {
              width: boardSize + 14,
              backgroundColor: theme.boardFrame,
              borderColor: theme.border,
              transform: [{ translateX: shakeX }],
            },
          ]}
        >
          <View style={{ width: boardSize, height: boardSize }}>
            {puzzle.zones.map((rowZones, i) => (
              <View key={i} style={{ flexDirection: 'row' }}>
                {rowZones.map((zone, j) => {
                  const isRobot = props.placed[i] === j;
                  const isSolutionGhost =
                    props.reveal && puzzle.solution[i] === j && !isRobot;
                  const isError =
                    props.errorCell && props.errorCell[0] === i && props.errorCell[1] === j;
                  const isHint =
                    props.hintCell && props.hintCell[0] === i && props.hintCell[1] === j;
                  const borderW = (cond: boolean) => (cond ? 2.4 : 0.6);
                  return (
                    <JellyPressable
                      key={j}
                      squash={1.7}
                      onPress={() => props.onCellPress(i, j)}
                      style={{
                        width: cell,
                        height: cell,
                        backgroundColor: theme.zones[zone % theme.zones.length],
                        borderColor: theme.zoneBorder,
                        borderTopWidth: borderW(i === 0 || puzzle.zones[i - 1][j] !== zone),
                        borderLeftWidth: borderW(j === 0 || puzzle.zones[i][j - 1] !== zone),
                        borderRightWidth: borderW(j === n - 1 || puzzle.zones[i][j + 1] !== zone),
                        borderBottomWidth: borderW(i === n - 1 || puzzle.zones[i + 1][j] !== zone),
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {/* circuit node */}
                      <View
                        style={{
                          position: 'absolute',
                          top: 3,
                          left: 3,
                          width: 4,
                          height: 4,
                          borderRadius: 2,
                          backgroundColor: theme.zoneBorder,
                          opacity: 0.35,
                        }}
                      />
                      {isHint && (
                        <Animated.View
                          style={[
                            StyleSheet.absoluteFill,
                            {
                              backgroundColor: theme.accent,
                              opacity: props.hintPulse,
                            },
                          ]}
                        />
                      )}
                      {isRobot ? (
                        <WaveBounce active={props.status === 'won'} index={i}>
                          <JellyPop>
                            <Robot size={cell * 0.86} theme={theme} mood={props.status === 'won' ? 'win' : 'happy'} />
                          </JellyPop>
                        </WaveBounce>
                      ) : isError ? (
                        <JellyPop>
                          <Robot size={cell * 0.86} theme={theme} mood="error" />
                        </JellyPop>
                      ) : isSolutionGhost ? (
                        <PopIn delay={i * 80}>
                          <View style={{ opacity: 0.45 }}>
                            <Robot size={cell * 0.86} theme={theme} />
                          </View>
                        </PopIn>
                      ) : props.marks[i]?.[j] ? (
                        <JellyPop>
                          <XMark size={cell * 0.62} color={theme.xMark} />
                        </JellyPop>
                      ) : null}
                    </JellyPressable>
                  );
                })}
              </View>
            ))}
          </View>
        </Animated.View>
      )}

      {props.banner && props.status === 'playing' && (
        <PopIn key={props.banner} style={{ width: '100%' }}>
          <View style={[styles.glass, styles.banner, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <T style={[styles.bannerText, { color: theme.text }]}>{props.banner}</T>
          </View>
        </PopIn>
      )}

      {props.status === 'won' && (
        <PopIn style={{ width: '100%' }}>
        <View style={[styles.glass, styles.resultCard, { backgroundColor: theme.surfaceStrong, borderColor: theme.border }]}>
          <Bob amount={8} duration={520}><Robot size={64} theme={theme} mood="win" /></Bob>
          <T style={[styles.resultTitle, { color: theme.text }]}>All signals clear!</T>
          <T style={[styles.diffSub, { color: theme.muted, textAlign: 'center' }]}>
            Solved in {fmtTime(props.seconds)} · Score {props.score}
            {props.hearts === 3 ? ' · flawless, no hearts lost' : ''}
          </T>
          <View style={styles.rowGap}>
            <JellyPressable onPress={props.onNew} style={[styles.primaryBtn, { backgroundColor: theme.accent }]}>
              <T style={[styles.btnText, { color: theme.onAccent }]}>Next puzzle</T>
            </JellyPressable>
            <JellyPressable onPress={props.onHome} style={[styles.glass, styles.halfBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <T style={[styles.btnText, { color: theme.text }]}>Home</T>
            </JellyPressable>
          </View>
        </View>
        </PopIn>
      )}

      {props.status === 'lost' && (
        <PopIn style={{ width: '100%' }}>
        <View style={[styles.glass, styles.resultCard, { backgroundColor: theme.surfaceStrong, borderColor: theme.border }]}>
          <Robot size={64} theme={theme} mood="error" />
          <T style={[styles.resultTitle, { color: theme.text }]}>Signals jammed</T>
          <T style={[styles.diffSub, { color: theme.muted, textAlign: 'center' }]}>
            Out of hearts. Retry this board, peek at the solution, or take a fresh one.
          </T>
          <View style={styles.rowGap}>
            <JellyPressable onPress={props.onRestart} style={[styles.primaryBtn, { backgroundColor: theme.accent }]}>
              <T style={[styles.btnText, { color: theme.onAccent }]}>Retry board</T>
            </JellyPressable>
            {!props.reveal && (
              <JellyPressable onPress={props.onReveal} style={[styles.glass, styles.halfBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <T style={[styles.btnText, { color: theme.text }]}>Show solution</T>
              </JellyPressable>
            )}
          </View>
          <JellyPressable onPress={props.onNew} style={{ marginTop: 10 }}>
            <T style={[styles.headerBtn, { color: theme.accent }]}>New puzzle instead</T>
          </JellyPressable>
        </View>
        </PopIn>
      )}

      {props.status === 'playing' && puzzle && (
        <>
          <View style={[styles.glass, styles.modeRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <JellyPressable
              onPress={() => props.onMode('mark')}
              style={[
                styles.modeBtn,
                props.mode === 'mark' && { backgroundColor: theme.accent },
              ]}
            >
              <T style={[styles.btnText, { color: props.mode === 'mark' ? theme.onAccent : theme.text }]}>
                ✕ Mark
              </T>
            </JellyPressable>
            <JellyPressable
              onPress={() => props.onMode('robot')}
              style={[
                styles.modeBtn,
                props.mode === 'robot' && { backgroundColor: theme.accent },
              ]}
            >
              <T style={[styles.btnText, { color: props.mode === 'robot' ? theme.onAccent : theme.text }]}>
                Place robot
              </T>
            </JellyPressable>
          </View>
          <T style={[styles.diffSub, { color: theme.muted, textAlign: 'center', marginTop: 6 }]}>
            Tap = mark ✕ · Double-tap = place robot · Tap a robot to pick it up
          </T>
          <View style={[styles.rowGap, { marginTop: 12 }]}>
            <JellyPressable
              onPress={props.onUndo}
              disabled={!props.canUndo}
              style={[styles.glass, styles.thirdBtn, { backgroundColor: theme.surface, borderColor: theme.border, opacity: props.canUndo ? 1 : 0.45 }]}
            >
              <T style={[styles.btnText, { color: theme.text }]}>Undo</T>
            </JellyPressable>
            <JellyPressable onPress={props.onHint} style={[styles.glass, styles.thirdBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <T style={[styles.btnText, { color: theme.text }]}>Hint</T>
            </JellyPressable>
            <JellyPressable onPress={props.onRestart} style={[styles.glass, styles.thirdBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <T style={[styles.btnText, { color: theme.text }]}>Restart</T>
            </JellyPressable>
          </View>
          <JellyPressable onPress={props.onNew} style={{ marginTop: 14, alignSelf: 'center' }}>
            <T style={[styles.headerBtn, { color: theme.accent }]}>Skip to a new puzzle</T>
          </JellyPressable>
        </>
      )}
    </ScrollView>
  );
}

// ---------------- How to play ----------------
function HowToOverlay(props: { theme: Theme; onClose: () => void }) {
  const { theme } = props;
  const rules: Array<[string, string]> = [
    ['One per zone', 'Every coloured zone gets exactly one robot.'],
    ['One per line', 'Each row and each column also gets exactly one robot.'],
    ['No touching', 'Robots cannot touch each other — not even diagonally. Their signals jam if they get too close.'],
    ['Mark first', 'Tap a cell to cross it out with ✕. Double-tap (or use Place robot mode) to put a robot down.'],
    ['Three hearts', 'A robot placed where the logic says it cannot go costs one heart. Obvious clashes only warn you.'],
    ['Pure logic', 'Every board has exactly one solution and can be solved by reasoning — never by guessing.'],
  ];
  return (
    <View style={styles.overlay}>
      <PopIn style={{ width: '100%', maxWidth: 480 }}>
      <View style={[styles.glass, styles.overlayCard, { backgroundColor: theme.surfaceStrong, borderColor: theme.border }]}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View style={{ alignItems: 'center', marginBottom: 6 }}>
            <Robot size={64} theme={theme} />
            <T style={[styles.resultTitle, { color: theme.text }]}>How to play Roboku</T>
          </View>
          {rules.map(([title, body]) => (
            <View key={title} style={{ marginTop: 12 }}>
              <T style={[styles.ruleTitle, { color: theme.text }]}>{title}</T>
              <T style={[styles.diffSub, { color: theme.muted }]}>{body}</T>
            </View>
          ))}
          <JellyPressable
            onPress={props.onClose}
            style={[styles.primaryBtn, { backgroundColor: theme.accent, marginTop: 20 }]}
          >
            <T style={[styles.btnText, { color: theme.onAccent }]}>Got it</T>
          </JellyPressable>
        </ScrollView>
      </View>
      </PopIn>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  homeContent: { padding: 20, paddingBottom: 36, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },
  gameContent: { padding: 14, paddingBottom: 32, alignItems: 'center', maxWidth: 620, width: '100%', alignSelf: 'center' },
  heroRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, marginBottom: 4 },
  title: { fontSize: 40, fontWeight: '800', letterSpacing: 0.5 },
  tagline: { fontSize: 14.5, lineHeight: 20, marginTop: 2 },
  glass: { borderWidth: 1, borderRadius: 26, padding: 16 },
  diffRow: { flexDirection: 'row', alignItems: 'center' },
  diffLabel: { fontSize: 20, fontWeight: '700' },
  diffSub: { fontSize: 13.5, lineHeight: 18 },
  diffStats: { fontSize: 12.5, marginTop: 4 },
  playPill: { borderRadius: 999, paddingHorizontal: 18, paddingVertical: 9, marginLeft: 12 },
  playPillText: { fontSize: 15, fontWeight: '700' },
  rowGap: { flexDirection: 'row', gap: 12, width: '100%' },
  halfBtn: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  thirdBtn: { flex: 1, alignItems: 'center', paddingVertical: 13 },
  btnText: { fontSize: 15, fontWeight: '600' },
  toggleState: { fontSize: 15, fontWeight: '800', marginLeft: 12 },
  footer: { fontSize: 12.5, textAlign: 'center', marginTop: 4 },
  gameHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 10,
  },
  headerBtn: { fontSize: 15, fontWeight: '600' },
  gameTitle: { fontSize: 18, fontWeight: '800' },
  hud: {
    flexDirection: 'row',
    width: '100%',
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginBottom: 12,
  },
  hudItem: { flex: 1, alignItems: 'center' },
  hudLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2 },
  hudValue: { fontSize: 18, fontWeight: '800', marginTop: 2 },
  boardFrame: { borderWidth: 1, borderRadius: 28, padding: 7, alignItems: 'center' },
  banner: { width: '100%', marginTop: 12, paddingVertical: 12 },
  bannerText: { fontSize: 14, lineHeight: 19, textAlign: 'center' },
  resultCard: { width: '100%', marginTop: 14, alignItems: 'center', gap: 8 },
  resultTitle: { fontSize: 24, fontWeight: '800' },
  primaryBtn: { flex: 1, borderRadius: 999, paddingVertical: 14, alignItems: 'center' },
  modeRow: { flexDirection: 'row', width: '100%', padding: 6, marginTop: 14, borderRadius: 999 },
  modeBtn: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 999 },
  overlay: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(10,12,35,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  overlayCard: { width: '100%', maxWidth: 480, maxHeight: '88%', padding: 22 },
  ruleTitle: { fontSize: 16, fontWeight: '700' },
});
