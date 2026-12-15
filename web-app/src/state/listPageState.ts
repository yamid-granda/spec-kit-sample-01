let currentListOffset = 0;

export function getListOffset(): number {
  return currentListOffset;
}

export function setListOffset(offset: number): void {
  currentListOffset = Math.max(0, Math.floor(offset));
}

export function resetListOffset(): void {
  currentListOffset = 0;
}
