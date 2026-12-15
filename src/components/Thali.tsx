import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

/** Cut-paper stand-in photo for the sample plate. */
export function Thali({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Path d="M0 0H200V200H0Z" fill="#3350EE" />
      <Circle cx={100} cy={100} r={88} fill="#D9D6E3" />
      <Circle cx={100} cy={100} r={79} fill="#F3F1F8" />
      <Circle cx={66} cy={62} r={27} fill="#B9B4C8" />
      <Circle cx={66} cy={62} r={22} fill="#FFB21A" />
      <Path d="M54 58 l9 -5 3 6 -8 5z M70 66 l8 -3 2 6 -8 3z" fill="#C8372D" />
      <Circle cx={132} cy={60} r={27} fill="#B9B4C8" />
      <Circle cx={132} cy={60} r={22} fill="#3F7A35" />
      <Path d="M120 54 l10 -3 3 9 -10 3z M134 62 l9 -2 2 8 -9 3z M125 67 l7 -1 1 6 -7 1z" fill="#FFF6DE" />
      <Ellipse cx={62} cy={128} rx={34} ry={24} fill="#FFFFFF" />
      <Path d="M44 122 l9 3 M58 134 l8 -4 M66 120 l9 2 M50 136 l6 2 M74 130 l8 3" stroke="#8A6A3B" strokeWidth={2.5} strokeLinecap="round" />
      <Circle cx={134} cy={128} r={33} fill="#E2AE6B" />
      <Path d="M112 112 C126 98 152 102 160 120 C150 114 128 108 112 112Z" fill="#EBC186" />
      <Path d="M122 122 l7 4 M138 134 l8 -3 M130 142 l5 3 M145 116 l6 4" stroke="#8A4B22" strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
}
