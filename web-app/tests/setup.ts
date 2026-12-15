import { cleanup } from '@testing-library/react';
import { afterEach } from 'vite-plus/test';
import { resetListOffset } from '../src/state/listPageState';

afterEach(() => {
  cleanup();
  resetListOffset();
});
