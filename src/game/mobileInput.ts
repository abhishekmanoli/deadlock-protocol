/**
 * Zero-re-render mutable touch input bus shared between MobileControls and PlayerController's useFrame.
 * Keeps two-thumb movement + camera look silky smooth at 60 FPS with zero React state churn.
 */
export const mobileInput = {
  moveX: 0, // -1 (left) .. +1 (right)
  moveY: 0, // -1 (back) .. +1 (forward)
  sprint: false,
  lookDeltaX: 0,
  lookDeltaY: 0,
  active: false,
};

export function resetMobileInput() {
  mobileInput.moveX = 0;
  mobileInput.moveY = 0;
  mobileInput.sprint = false;
  mobileInput.lookDeltaX = 0;
  mobileInput.lookDeltaY = 0;
  mobileInput.active = false;
}
