import { Line } from '@react-three/drei';
import type { AlignmentGuide } from '../utils/alignmentUtils';

interface AlignmentGuides3DProps {
  guides: AlignmentGuide[];
}

export function AlignmentGuides3D({ guides }: AlignmentGuides3DProps) {
  if (guides.length === 0) return null;

  return (
    <group>
      {guides.map((guide, i) => {
        const points: [number, number, number][] =
          guide.axis === 'x'
            ? [
                [guide.value, guide.y + 0.05, guide.extent[0]],
                [guide.value, guide.y + 0.05, guide.extent[1]],
              ]
            : [
                [guide.extent[0], guide.y + 0.05, guide.value],
                [guide.extent[1], guide.y + 0.05, guide.value],
              ];

        return (
          <Line
            key={`${guide.axis}-${guide.value}-${i}`}
            points={points}
            color="#4a90d9"
            lineWidth={1}
            dashed={false}
          />
        );
      })}
    </group>
  );
}
