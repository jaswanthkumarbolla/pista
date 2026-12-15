import { useEffect, type ReactNode } from 'react';
import { Platform, View, type GestureResponderEvent } from 'react-native';
import Animated, {
  Easing,
  makeMutable,
  measure,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { C } from '../theme';

/** Where the person is pointing: the cursor on a computer, the last touch on a phone. `on` fades to 0 when they stop. */
export const gaze = { x: makeMutable(0), y: makeMutable(0), on: makeMutable(0), /** Ticks every frame while someone is being watched. */ tick: makeMutable(0) };

const lookAt = (x: number, y: number) => {
  gaze.x.value = x;
  gaze.y.value = y;
  gaze.on.value = 1;
  gaze.on.value = withDelay(2600, withTiming(0, { duration: 400 }));
  gaze.tick.value = 0;
  gaze.tick.value = withTiming(1, { duration: 3000, easing: Easing.linear });
};

/** Wraps the app and watches, without getting in the way of any tap. */
export function GazeRoot({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const move = (e: PointerEvent) => lookAt(e.clientX, e.clientY);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', move, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', move);
    };
  }, []);
  const touch = Platform.OS === 'web' ? undefined : (e: GestureResponderEvent) => lookAt(e.nativeEvent.pageX, e.nativeEvent.pageY);
  return (
    <View style={{ flex: 1 }} onTouchStart={touch} onTouchMove={touch}>
      {children}
    </View>
  );
}

/**
 * The white of an eye with a pupil that looks at the pointer. Three unseen dots tell it which way its own left,
 * right, up and down really are, so it still looks the right way when Pista is mirrored, climbing or upside down.
 */
export function LiveEye({ r, lid, lidColor, idle, idleY = 0 }: { r: number; lid: SharedValue<number>; lidColor: string; idle: SharedValue<number>; idleY?: number }) {
  const still = useReducedMotion();
  const o = useAnimatedRef<Animated.View>();
  const a = useAnimatedRef<Animated.View>();
  const b = useAnimatedRef<Animated.View>();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const far = r * 0.42;

  useAnimatedReaction(
    () => gaze.tick.value,
    () => {
      if (gaze.on.value < 0.02) return;
      const px = gaze.x.value;
      const py = gaze.y.value;
      const c = measure(o);
      const right = measure(a);
      const down = measure(b);
      if (!c || !right || !down || !c.width) return;
      const ax = right.pageX - c.pageX;
      const ay = right.pageY - c.pageY;
      const bx = down.pageX - c.pageX;
      const by = down.pageY - c.pageY;
      const la = Math.hypot(ax, ay) || 1;
      const lb = Math.hypot(bx, by) || 1;
      const dx = px - c.pageX;
      const dy = py - c.pageY;
      const dist = Math.hypot(dx, dy) || 1;
      const reach = (far * Math.min(1, dist / 70)) / dist;
      // A step closer each frame, rather than a new animation, so he keeps watching smoothly even while he walks.
      const step = still ? 1 : 0.28;
      x.value += (((dx * ax + dy * ay) / la) * reach - x.value) * step;
      y.value += (((dx * bx + dy * by) / lb) * reach - y.value) * step;
    },
  );

  const pupil = useAnimatedStyle(() => {
    const on = gaze.on.value;
    return { transform: [{ translateX: x.value * on + idle.value * r * (1 - on) }, { translateY: y.value * on + idleY * r * (1 - on) }] };
  });
  const eyelid = useAnimatedStyle(() => ({ height: r * 2 * lid.value }));
  const p = r * 1.18;
  const dot = { position: 'absolute', width: 1, height: 1 } as const;
  return (
    <View style={{ width: r * 2, height: r * 2 }}>
      <View style={{ width: r * 2, height: r * 2, borderRadius: r, overflow: 'hidden', backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[{ width: p, height: p, borderRadius: p / 2, backgroundColor: C.ink }, pupil]}>
          <View style={{ position: 'absolute', right: p * 0.14, top: p * 0.12, width: p * 0.34, height: p * 0.34, borderRadius: p * 0.17, backgroundColor: C.paper }} />
          <View style={{ position: 'absolute', left: p * 0.2, bottom: p * 0.18, width: p * 0.15, height: p * 0.15, borderRadius: p * 0.08, backgroundColor: C.paper }} />
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: lidColor }, eyelid]} />
      </View>
      <Animated.View ref={o} collapsable={false} style={[dot, { left: r, top: r }]} />
      <Animated.View ref={a} collapsable={false} style={[dot, { left: r + 20, top: r }]} />
      <Animated.View ref={b} collapsable={false} style={[dot, { left: r, top: r + 20 }]} />
    </View>
  );
}
