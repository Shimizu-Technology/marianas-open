import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter, useNavigate } from 'react-router-dom';

const client = vi.hoisted(() => {
  const config = { disable_session_recording: false };
  return {
    config,
    init: vi.fn((_key: string, options: { disable_session_recording?: boolean }) => { config.disable_session_recording = Boolean(options.disable_session_recording); }),
    capture: vi.fn(), identify: vi.fn(), reset: vi.fn(), get_property: vi.fn(),
    startSessionRecording: vi.fn(() => { config.disable_session_recording = false; }),
    stopSessionRecording: vi.fn(() => { config.disable_session_recording = true; }),
  };
});
vi.mock('posthog-js', () => ({ default: client }));
const auth = vi.hoisted(() => ({ isSignedIn: false, userId: null as string | null, isLoading: false }));
vi.mock('../contexts/AuthContext', () => ({ useAuthContext: () => auth }));
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

it('waits for a paint and idle time, then captures one pageview without duplicating it on rerender', async () => {
  vi.resetModules();
  vi.stubEnv('VITE_PUBLIC_POSTHOG_KEY', 'phc_test');
  const frames: FrameRequestCallback[] = [];
  let idle: IdleRequestCallback | undefined;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.push(cb); return frames.length; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal('requestIdleCallback', (cb: IdleRequestCallback) => { idle = cb; return 1; });
  vi.stubGlobal('cancelIdleCallback', vi.fn());
  const { PostHogProvider, PostHogPageView } = await import('./PostHogProvider');
  function NavigateBeforeIdle() { const navigate = useNavigate(); return <button onClick={() => navigate('/rankings?type=team')}>Navigate</button>; }
  const ui = <MemoryRouter initialEntries={['/calendar?year=2027']}><PostHogProvider><PostHogPageView /><NavigateBeforeIdle /></PostHogProvider></MemoryRouter>;
  const view = render(ui);
  expect(client.init).not.toHaveBeenCalled();
  act(() => frames.shift()!(0));
  expect(client.init).not.toHaveBeenCalled();
  act(() => frames.shift()!(16));
  expect(client.init).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Navigate' }));
  await act(async () => idle!({ didTimeout: false, timeRemaining: () => 50 }));
  await waitFor(() => expect(client.capture).toHaveBeenCalledTimes(1));
  expect(client.capture).toHaveBeenCalledWith('$pageview', expect.objectContaining({ $pathname: '/rankings', $search: '?type=team' }));
  view.rerender(ui);
  expect(client.init).toHaveBeenCalledTimes(1);
  expect(client.capture).toHaveBeenCalledTimes(1);
});

it('resets a persisted staff identity when returning to admin anonymously after an unmount', async () => {
  // Initialize a client through the same deferred provider path.
  vi.stubEnv('VITE_PUBLIC_POSTHOG_KEY', 'phc_test');
  vi.resetModules();
  const module = await import('./PostHogProvider');
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.push(cb); return frames.length; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal('requestIdleCallback', (cb: IdleRequestCallback) => { cb({ didTimeout: false, timeRemaining: () => 50 }); return 1; });
  vi.stubGlobal('cancelIdleCallback', vi.fn());
  auth.isSignedIn = true; auth.userId = 'staff-123';
  const view = render(<module.PostHogProvider><module.PostHogIdentitySync /></module.PostHogProvider>);
  act(() => frames.shift()!(0)); act(() => frames.shift()!(16));
  await waitFor(() => expect(client.identify).toHaveBeenCalledWith('staff-123', { user_id: 'staff-123' }));
  view.rerender(<module.PostHogProvider><div>Public page</div></module.PostHogProvider>);
  auth.isSignedIn = false; auth.userId = null;
  client.get_property.mockReturnValue('staff-123');
  view.rerender(<module.PostHogProvider><module.PostHogIdentitySync /></module.PostHogProvider>);
  expect(client.get_property).toHaveBeenCalledWith('$user_id');
  expect(client.reset).toHaveBeenCalledTimes(1);
});

it('never records admin pages and resumes replay on public pages', async () => {
  vi.resetModules();
  vi.stubEnv('VITE_PUBLIC_POSTHOG_KEY', 'phc_test');
  window.history.replaceState(null, '', '/admin/reports');
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.push(cb); return frames.length; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal('requestIdleCallback', (cb: IdleRequestCallback) => { cb({ didTimeout: false, timeRemaining: () => 50 }); return 1; });
  vi.stubGlobal('cancelIdleCallback', vi.fn());
  const { PostHogProvider, PostHogPageView } = await import('./PostHogProvider');
  function Go({ to }: { to: string }) { const navigate = useNavigate(); return <button onClick={() => navigate(to)}>{to}</button>; }
  render(
    <MemoryRouter initialEntries={['/admin/reports']}>
      <PostHogProvider><PostHogPageView /><Go to="/reports/2031" /><Go to="/admin/reports/1/preview" /></PostHogProvider>
    </MemoryRouter>,
  );
  act(() => frames.shift()!(0)); act(() => frames.shift()!(16));
  await waitFor(() => expect(client.init).toHaveBeenCalledWith('phc_test', expect.objectContaining({ disable_session_recording: true })));
  await waitFor(() => expect(client.capture).toHaveBeenCalledTimes(1));
  expect(client.startSessionRecording).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: '/reports/2031' }));
  await waitFor(() => expect(client.startSessionRecording).toHaveBeenCalledTimes(1));
  expect(client.config.disable_session_recording).toBe(false);

  fireEvent.click(screen.getByRole('button', { name: '/admin/reports/1/preview' }));
  await waitFor(() => expect(client.stopSessionRecording).toHaveBeenCalledTimes(1));
  window.history.replaceState(null, '', '/');
});

it('treats mixed-case and encoded admin URLs as admin, on direct entry and navigation', async () => {
  vi.resetModules();
  vi.stubEnv('VITE_PUBLIC_POSTHOG_KEY', 'phc_test');
  window.history.replaceState(null, '', '/Admin/Reports');
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.push(cb); return frames.length; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal('requestIdleCallback', (cb: IdleRequestCallback) => { cb({ didTimeout: false, timeRemaining: () => 50 }); return 1; });
  vi.stubGlobal('cancelIdleCallback', vi.fn());
  const { PostHogProvider, PostHogPageView, isAdminPath } = await import('./PostHogProvider');
  expect(['/admin', '/ADMIN', '/admin/', '/%61dmin/reports', '/Admin/reports/1/preview'].every(isAdminPath)).toBe(true);
  expect(['/', '/reports', '/administrator', '/reports/admin'].some(isAdminPath)).toBe(false);
  function Go({ to }: { to: string }) { const navigate = useNavigate(); return <button onClick={() => navigate(to)}>{to}</button>; }
  render(
    <MemoryRouter initialEntries={['/Admin/Reports']}>
      <PostHogProvider><PostHogPageView /><Go to="/reports" /><Go to="/ADMIN/reports?edit=7" /></PostHogProvider>
    </MemoryRouter>,
  );
  act(() => frames.shift()!(0)); act(() => frames.shift()!(16));
  await waitFor(() => expect(client.init).toHaveBeenCalledWith('phc_test', expect.objectContaining({ disable_session_recording: true })));
  await waitFor(() => expect(client.capture).toHaveBeenCalledWith('$pageview', expect.objectContaining({ area: 'admin' })));
  expect(client.startSessionRecording).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: '/reports' }));
  await waitFor(() => expect(client.startSessionRecording).toHaveBeenCalledTimes(1));
  expect(client.capture).toHaveBeenLastCalledWith('$pageview', expect.objectContaining({ area: 'public' }));

  fireEvent.click(screen.getByRole('button', { name: '/ADMIN/reports?edit=7' }));
  await waitFor(() => expect(client.stopSessionRecording).toHaveBeenCalledTimes(1));
  expect(client.config.disable_session_recording).toBe(true);
  window.history.replaceState(null, '', '/');
});
