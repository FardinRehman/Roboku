import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Pressable,
  PressableProps,
  StyleProp,
  View,
  ViewStyle,
} from 'react-native';

/**
 * Jelly animation kit (built-in Animated API, native driver).
 * Squash-and-stretch springs everywhere, no extra dependencies,
 * so it stays smooth on low-end Android and in the web export.
 */

const JELLY_SPRING = { friction: 4.2, tension: 180, useNativeDriver: true } as const;

/** Pressable that squashes like jelly on press and springs back with overshoot. */
export function JellyPressable(
  props: PressableProps & { style?: StyleProp<ViewStyle>; squash?: number },
) {
  const { style, squash = 1, onPressIn, onPressOut, children, ...rest } = props;
  const anim = useRef(new Animated.Value(0)).current; // 0 = rest, 1 = squashed
  const scaleX = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + 0.045 * squash] });
  const scaleY = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1 - 0.07 * squash] });
  const flat = StyleSheet.flatten(style) as ViewStyle | undefined;
  const wrapStyle: { flex?: number; width?: '100%'; alignSelf?: ViewStyle['alignSelf'] } = {};
  if (flat?.flex) wrapStyle.flex = flat.flex;
  if (flat?.width === '100%') wrapStyle.width = '100%';
  if (flat?.alignSelf) wrapStyle.alignSelf = flat.alignSelf;
  return (
    <Pressable
      {...rest}
      style={wrapStyle}
      onPressIn={(e) => {
        Animated.spring(anim, { toValue: 1, ...JELLY_SPRING }).start();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        Animated.spring(anim, { toValue: 0, friction: 3.4, tension: 160, useNativeDriver: true }).start();
        onPressOut?.(e);
      }}
    >
      <Animated.View style={[style, { transform: [{ scaleX }, { scaleY }] }]}>
        {typeof children === 'function' ? null : children}
      </Animated.View>
    </Pressable>
  );
}

/** Entrance: pops in with a jelly spring (scale + rise + fade), staggered by delay. */
export function PopIn(props: {
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const t = setTimeout(() => {
      Animated.spring(anim, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start();
    }, props.delay ?? 0);
    return () => clearTimeout(t);
  }, [anim, props.delay]);
  const scale = anim.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] });
  const scaleY = anim.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.8, 1.04, 1] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [18, 0] });
  return (
    <Animated.View
      style={[props.style, { opacity: anim, transform: [{ translateY }, { scaleX: scale }, { scaleY }] }]}
    >
      {props.children}
    </Animated.View>
  );
}

/** Screen transition wrapper: gentle fade + slide + settle. Re-mount via key. */
export function ScreenIn(props: { children: React.ReactNode }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(anim, { toValue: 1, friction: 7, tension: 90, useNativeDriver: true }).start();
  }, [anim]);
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [26, 0] });
  const scale = anim.interpolate({ inputRange: [0, 1], outputRange: [0.975, 1] });
  return (
    <Animated.View style={{ flex: 1, opacity: anim, transform: [{ translateY }, { scale }] }}>
      {props.children}
    </Animated.View>
  );
}

/** Idle bobbing (hero / loading robot). */
export function Bob(props: { children: React.ReactNode; amount?: number; duration?: number }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: props.duration ?? 1100, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: props.duration ?? 1100, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [anim, props.duration]);
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -(props.amount ?? 7)] });
  const scaleY = anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.97, 1.02] });
  return <Animated.View style={{ transform: [{ translateY }, { scaleY }] }}>{props.children}</Animated.View>;
}

/** Mount pop for a freshly placed robot / X mark: squash, stretch, settle. */
export function JellyPop(props: { children: React.ReactNode; delay?: number }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const t = setTimeout(() => {
      Animated.spring(anim, { toValue: 1, friction: 3.6, tension: 200, useNativeDriver: true }).start();
    }, props.delay ?? 0);
    return () => clearTimeout(t);
  }, [anim, props.delay]);
  const scaleX = anim.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0.2, 1.18, 1] });
  const scaleY = anim.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0.2, 0.82, 1] });
  const translateY = anim.interpolate({ inputRange: [0, 0.55, 1], outputRange: [-10, 2, 0] });
  return (
    <Animated.View style={{ opacity: anim, transform: [{ translateY }, { scaleX }, { scaleY }] }}>
      {props.children}
    </Animated.View>
  );
}

/** Celebration wave: robots bounce in a staggered wave while active. */
export function WaveBounce(props: { active: boolean; index: number; children: React.ReactNode }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!props.active) return;
    let loop: Animated.CompositeAnimation | null = null;
    const t = setTimeout(() => {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(anim, { toValue: 1, duration: 260, useNativeDriver: true }),
          Animated.timing(anim, { toValue: 0, duration: 340, useNativeDriver: true }),
          Animated.delay(420),
        ]),
      );
      loop.start();
    }, props.index * 110);
    return () => {
      clearTimeout(t);
      loop?.stop();
      anim.setValue(0);
    };
  }, [props.active, props.index, anim]);
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -9] });
  const scaleY = anim.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 1.06, 0.94] });
  const rotate = anim.interpolate({ inputRange: [0, 1], outputRange: ['-3deg', '3deg'] });
  return (
    <Animated.View style={{ transform: [{ translateY }, { scaleY }, { rotate }] }}>
      {props.children}
    </Animated.View>
  );
}

/** Heart that pops when its filled state changes (loss = shrink-spin, gain = grow). */
export function JellyHeart(props: { filled: boolean; color: string; dimColor: string }) {
  const anim = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    anim.setValue(props.filled ? 0.4 : 1.7);
    Animated.spring(anim, { toValue: 1, friction: 3.2, tension: 200, useNativeDriver: true }).start();
  }, [props.filled, anim]);
  const rotate = anim.interpolate({ inputRange: [0.4, 1, 1.7], outputRange: ['-18deg', '0deg', '22deg'] });
  return (
    <Animated.Text
      maxFontSizeMultiplier={1.15}
      style={{
        fontSize: 18,
        fontWeight: '800',
        color: props.filled ? props.color : props.dimColor,
        transform: [{ scale: anim }, { rotate }],
      }}
    >
      ♥
    </Animated.Text>
  );
}

/** Value that jelly-pulses whenever it changes (score / robots count). */
export function PulseOnChange(props: {
  value: number;
  children: React.ReactNode;
}) {
  const anim = useRef(new Animated.Value(1)).current;
  const prev = useRef(props.value);
  useEffect(() => {
    if (prev.current === props.value) return;
    prev.current = props.value;
    anim.setValue(1.28);
    Animated.spring(anim, { toValue: 1, friction: 3.4, tension: 190, useNativeDriver: true }).start();
  }, [props.value, anim]);
  return <Animated.View style={{ transform: [{ scale: anim }] }}>{props.children}</Animated.View>;
}

const CONFETTI_COLORS = ['#818cf8', '#f472b6', '#34d399', '#fbbf24', '#38bdf8', '#a78bfa'];

/** Lightweight confetti burst (pure Animated views, pointerEvents none). */
export function Confetti(props: { active: boolean; count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: props.count ?? 42 }, (_, i) => ({
        x: ((i * 37) % 100) / 100,
        delay: (i % 14) * 70,
        drift: ((i * 53) % 90) - 45,
        size: 6 + ((i * 29) % 7),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        round: i % 3 === 0,
        spin: ((i * 71) % 540) - 270,
      })),
    [props.count],
  );
  if (!props.active) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
      {pieces.map((p, i) => (
        <ConfettiPiece key={i} {...p} />
      ))}
    </View>
  );
}

function ConfettiPiece(p: {
  x: number;
  delay: number;
  drift: number;
  size: number;
  color: string;
  round: boolean;
  spin: number;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: 1,
      duration: 2600,
      delay: p.delay,
      useNativeDriver: true,
    }).start();
  }, [anim, p.delay]);
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [-30, 760] });
  const translateX = anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, p.drift, -p.drift / 2] });
  const rotate = anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] });
  const opacity = anim.interpolate({ inputRange: [0, 0.08, 0.85, 1], outputRange: [0, 1, 1, 0] });
  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: 0,
        left: `${p.x * 100}%`,
        width: p.size,
        height: p.round ? p.size : p.size * 0.45,
        borderRadius: p.round ? p.size / 2 : 2,
        backgroundColor: p.color,
        opacity,
        transform: [{ translateY }, { translateX }, { rotate }],
      }}
    />
  );
}

// v1.0.1 jelly UI
