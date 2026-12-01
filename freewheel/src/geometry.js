// Builds the bicycle's matrices from its masses, lengths and inertias, by the
// formulas of Appendix A of Meijaard et al. (2007). Lengths in metres, masses
// in kilograms, inertias in kg m^2; z points down, so heights are negative.
//
// `gyro` scales the wheels' spin angular momentum (1 is the real bike, 0
// switches the gyroscopic effect off) without changing anything else.

export const BENCHMARK_PARAMS = {
  wheelbase: 1.02,
  trail: 0.08,
  steerTilt: Math.PI / 10,
  gyro: 1,
  rear: { r: 0.3, m: 2, Ixx: 0.0603, Iyy: 0.12 },
  body: { x: 0.3, z: -0.9, m: 85, Ixx: 9.2, Ixz: 2.4, Iyy: 11, Izz: 2.8 },
  fork: { x: 0.9, z: -0.7, m: 4, Ixx: 0.05892, Ixz: -0.00756, Iyy: 0.06, Izz: 0.00708 },
  front: { r: 0.35, m: 3, Ixx: 0.1405, Iyy: 0.28 },
};

export function bikeFromParams(p) {
  const { wheelbase: w, trail: c, steerTilt: lam, gyro, rear: R, body: B, fork: H, front: F } = p;
  const sl = Math.sin(lam);
  const cl = Math.cos(lam);

  // The whole bike, rigid with the steering locked straight.
  const mT = R.m + B.m + H.m + F.m;
  const xT = (B.x * B.m + H.x * H.m + w * F.m) / mT;
  const zT = (-R.r * R.m + B.z * B.m + H.z * H.m - F.r * F.m) / mT;
  const ITxx = R.Ixx + B.Ixx + H.Ixx + F.Ixx + R.m * R.r ** 2 + B.m * B.z ** 2 + H.m * H.z ** 2 + F.m * F.r ** 2;
  const ITxz = B.Ixz + H.Ixz - B.m * B.x * B.z - H.m * H.x * H.z + F.m * w * F.r;
  const ITzz = R.Ixx + B.Izz + H.Izz + F.Ixx + B.m * B.x ** 2 + H.m * H.x ** 2 + F.m * w ** 2;

  // The front assembly: fork, handlebars and front wheel.
  const mA = H.m + F.m;
  const xA = (H.x * H.m + w * F.m) / mA;
  const zA = (H.z * H.m - F.r * F.m) / mA;
  const IAxx = H.Ixx + F.Ixx + H.m * (H.z - zA) ** 2 + F.m * (F.r + zA) ** 2;
  const IAxz = H.Ixz - H.m * (H.x - xA) * (H.z - zA) + F.m * (w - xA) * (F.r + zA);
  const IAzz = H.Izz + F.Ixx + H.m * (H.x - xA) ** 2 + F.m * (w - xA) ** 2;
  // How far the front assembly's centre of mass sits ahead of the steering axis.
  const uA = (xA - w - c) * cl - zA * sl;
  const IAll = mA * uA ** 2 + IAxx * sl ** 2 + 2 * IAxz * sl * cl + IAzz * cl ** 2;
  const IAlx = -mA * uA * zA + IAxx * sl + IAxz * cl;
  const IAlz = mA * uA * xA + IAxz * sl + IAzz * cl;

  const mu = (c / w) * cl;
  const SR = (gyro * R.Iyy) / R.r;
  const SF = (gyro * F.Iyy) / F.r;
  const ST = SR + SF;
  const SA = mA * uA + mu * mT * xT;

  const m12 = IAlx + mu * ITxz;
  return {
    M: [
      [ITxx, m12],
      [m12, IAll + 2 * mu * IAlz + mu ** 2 * ITzz],
    ],
    C1: [
      [0, mu * ST + SF * cl + (ITxz / w) * cl - mu * mT * zT],
      [-(mu * ST + SF * cl), (IAlz / w) * cl + mu * (SA + (ITzz / w) * cl)],
    ],
    K0: [
      [mT * zT, -SA],
      [-SA, -SA * sl],
    ],
    K2: [
      [0, ((ST - mT * zT) / w) * cl],
      [0, ((SA + SF * sl) / w) * cl],
    ],
    wheelbase: w,
    trail: c,
    steerTilt: lam,
    frontOffset: uA,
  };
}
