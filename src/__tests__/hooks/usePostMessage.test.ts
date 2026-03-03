import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { notifyNodeClick } from '../../hooks/usePostMessage';

describe('notifyNodeClick', () => {
  let postMessageSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    postMessageSpy = vi.spyOn(window.parent, 'postMessage');
  });

  afterEach(() => {
    postMessageSpy.mockRestore();
  });

  it('在 iframe 中时向父页面发送 nodeClick 消息', () => {
    // 模拟在 iframe 中（window.parent !== window）
    const fakeParent = { postMessage: vi.fn() } as unknown as Window;
    Object.defineProperty(window, 'parent', { value: fakeParent, writable: true });

    notifyNodeClick('node-1', 'Test Node');

    expect(fakeParent.postMessage).toHaveBeenCalledWith(
      { type: 'zedlo:nodeClick', nodeId: 'node-1', label: 'Test Node' },
      '*',
    );

    // 恢复
    Object.defineProperty(window, 'parent', { value: window, writable: true });
  });

  it('不在 iframe 中时不发送消息', () => {
    // window.parent === window（默认 jsdom 行为）
    Object.defineProperty(window, 'parent', { value: window, writable: true });

    notifyNodeClick('node-1', 'Test Node');

    // postMessage 不应该被调用（因为 parent === window 的守卫）
    expect(postMessageSpy).not.toHaveBeenCalled();
  });
});
