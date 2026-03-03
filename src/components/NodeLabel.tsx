import { useRef, useState, useEffect, useCallback, memo } from 'react';
import { Billboard, Text, Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import * as THREE from 'three';
import type { TextStyle } from '../types';
import { resolveTextStyle } from '../types';
import { ptToWorld } from '../utils/unitUtils';
import { getFontUrl } from '../services/fontService';

interface NodeLabelProps {
  text: string;
  textStyle?: TextStyle;
  yOffset?: number;
  hideDistance?: number;
  isEditing?: boolean;
  onCommit?: (newText: string) => void;
  onCancel?: () => void;
}

const _worldPos = new THREE.Vector3();

/** 每 N 帧检测一次距离，降低每帧计算开销 */
const CHECK_INTERVAL = 6;

function NodeLabelImpl({
  text,
  textStyle,
  yOffset = 1,
  hideDistance = 25,
  isEditing = false,
  onCommit,
  onCancel,
}: NodeLabelProps) {
  const ts = resolveTextStyle(textStyle);
  const fontUrl = getFontUrl(ts.fontFamily);
  const groupRef = useRef<Group>(null);
  const [visible, setVisible] = useState(true);
  const frameCount = useRef(0);

  useFrame(({ camera }) => {
    // 每 CHECK_INTERVAL 帧检测一次，降低大规模场景下的 CPU 开销
    if (++frameCount.current % CHECK_INTERVAL !== 0) return;
    if (!groupRef.current) return;
    groupRef.current.getWorldPosition(_worldPos);
    const dist = camera.position.distanceTo(_worldPos);
    const shouldShow = dist < hideDistance;
    if (shouldShow !== visible) setVisible(shouldShow);
  });

  if (isEditing) {
    return (
      <group ref={groupRef}>
        <Billboard position={[0, yOffset, 0]} follow lockX={false} lockY={false} lockZ={false}>
          <Html center style={{ pointerEvents: 'auto' }}>
            <InlineLabelInput defaultValue={text} onCommit={onCommit} onCancel={onCancel} />
          </Html>
        </Billboard>
      </group>
    );
  }

  return (
    <group ref={groupRef}>
      <Billboard position={[0, yOffset, 0]} follow lockX={false} lockY={false} lockZ={false}>
        <Text
          font={fontUrl ?? undefined}
          fontSize={ptToWorld(ts.fontSize)}
          color={ts.fontColor}
          fontWeight={ts.bold ? 'bold' : 'normal'}
          fontStyle={ts.italic ? 'italic' : 'normal'}
          textAlign={ts.textAlign}
          anchorX="center"
          anchorY="bottom"
          outlineWidth={0.03}
          outlineColor="#0f172a"
          visible={visible}
        >
          {text}
        </Text>
      </Billboard>
    </group>
  );
}

/** Inline input for label editing — rendered via Html overlay */
function InlineLabelInput({
  defaultValue,
  onCommit,
  onCancel,
}: {
  defaultValue: string;
  onCommit?: (newText: string) => void;
  onCancel?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const isCancelling = useRef(false);
  const [value, setValue] = useState(defaultValue);

  useEffect(() => {
    // Auto-focus and select all text when entering edit mode
    const input = inputRef.current;
    if (input) {
      input.focus();
      input.select();
    }
  }, []);

  const commit = useCallback(() => {
    if (isCancelling.current) return;
    const trimmed = value.trim();
    onCommit?.(trimmed || defaultValue);
  }, [value, defaultValue, onCommit]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      // Stop propagation to prevent useKeyboardShortcuts from intercepting
      e.stopPropagation();
      if (e.key === 'Enter') {
        commit();
      } else if (e.key === 'Escape') {
        isCancelling.current = true;
        onCancel?.();
      }
    },
    [commit, onCancel],
  );

  return (
    <input
      ref={inputRef}
      type="text"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={handleKeyDown}
      onBlur={commit}
      style={{
        width: '140px',
        padding: '2px 6px',
        fontSize: '13px',
        fontFamily: 'inherit',
        color: '#e2e8f0',
        backgroundColor: '#1e293b',
        border: '1px solid #60a5fa',
        borderRadius: '3px',
        outline: 'none',
        textAlign: 'center',
      }}
    />
  );
}

/** React.memo: 仅在视觉相关 props 变化时重渲染，避免字体修改触发全场景闪烁 */
export const NodeLabel = memo(
  NodeLabelImpl,
  (prev, next) =>
    prev.text === next.text &&
    prev.textStyle === next.textStyle &&
    prev.yOffset === next.yOffset &&
    prev.hideDistance === next.hideDistance &&
    prev.isEditing === next.isEditing,
);
