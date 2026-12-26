#pragma region VEXcode Generated Robot Configuration
// Make sure all required headers are included.
#include <stdio.h>
#include <stdlib.h>
#include <stdbool.h>
#include <math.h>
#include <string.h>


#include "vex.h"

using namespace vex;

// Brain should be defined by default
brain Brain;


// START IQ MACROS
#define waitUntil(condition)                                                   \
  do {                                                                         \
    wait(5, msec);                                                             \
  } while (!(condition))

#define repeat(iterations)                                                     \
  for (int iterator = 0; iterator < iterations; iterator++)
// END IQ MACROS


// Robot configuration code.
inertial BrainInertial = inertial();
controller Controller = controller();
motor Left = motor(PORT7, true);
motor Right = motor(PORT12, false);
motor shootMotorA = motor(PORT8, false);
motor shootMotorB = motor(PORT11, true);
motor_group shoot = motor_group(shootMotorA, shootMotorB);

motor arm = motor(PORT6, true);
motor intake = motor(PORT1, false);
touchled TouchLED10 = touchled(PORT10);


// generating and setting random seed
void initializeRandomSeed(){
  wait(100,msec);
  double xAxis = BrainInertial.acceleration(xaxis) * 1000;
  double yAxis = BrainInertial.acceleration(yaxis) * 1000;
  double zAxis = BrainInertial.acceleration(zaxis) * 1000;
  // Combine these values into a single integer
  int seed = int(
    xAxis + yAxis + zAxis
  );
  // Set the seed
  srand(seed); 
}



void vexcodeInit() {

  // Initializing random seed.
  initializeRandomSeed(); 
}


// define variable for remote controller enable/disable
bool RemoteControlCodeEnabled = true;

#pragma endregion VEXcode Generated Robot Configuration

/*
 TEAM Skyward - AUTONOMOUS ROUTE 5
 3x L4 and red bags 3, 4 = as in Skyward_FirstBag_Loop (only the arm of L4 #1 is slower: L4_1_ARM_SPEED).
 Red bags 1, 2: same extra reverse times as before (500 ms), but one run without a stop, fired while the robot is still moving (momentum).
 From RED bag 5 on: SHOOT WHILE MOVING (STM), see the STM_ values.
 L4 #1        : Skyward's original code, unchanged.
 L4 #2 and #3 : route from "dung_auto (1).iqblocks", numbers corrected from the test videos.
 L4 #2/#3     : turns AND straight moves are held by the gyro.
 Color bags #1, #2 and the loop : straight along the wall by gyro, almost parallel (1.5 degrees), same lean forward and backward.
 Shot #1      : waits for the bag first (BAG1_WAIT_MS), then reverses BACK_EXTRA_1_MS along the wall and fires while reversing.
 After that   : Skyward's shot #2 and shooting loop (same distances and times), now held straight along the wall by the gyro.
 START POSITION: the same as the original Skyward route, SQUARE to the wall (the gyro uses it to find the wall direction).
 No distance sensor: shooter load/reload is time-based.
 WARNING: Starts with shooter RELEASED: startup pull is 5000ms by time.
 EUp retries failed gyro setup; touch LED starts; FDown aborts.
*/

// Drive sides used by the motion code (DL = physical LEFT wheel, DR = physical RIGHT wheel).
// 0 = DL is the device "Left" (PORT7).  1 = swapped (DL is "Right" PORT12): use it if turn LEFT turns RIGHT.
#define SWAP_DRIVE_SIDES 0
#if SWAP_DRIVE_SIDES
motor& DL = Right;
motor& DR = Left;
#else
motor& DL = Left;
motor& DR = Right;
#endif


// ============================================================
// TUNABLE VALUES  (tune in this order: 1 WHEEL_TRAVEL_MM, 2 turns, 3 straight)
// ============================================================

// --- Geometry ---------------------------------------------------------------
// !! MEASURE THIS FIRST. Run the straight test (1000 mm) and measure the real distance.
//    new WHEEL_TRAVEL_MM = old WHEEL_TRAVEL_MM * (real distance / 1000)
//    (robot went 940 mm instead of 1000 -> multiply by 0.94)
const double WHEEL_TRAVEL_MM  = 200.0;  // mm the robot moves per ONE wheel revolution (IQ standard wheel ~200)
const double DRIVE_GEAR_RATIO = 1.0;    // motor revolutions per wheel revolution (1.0 = direct)

// --- Drive (straight) (Tieu Hoc 2 values) -----------------------------------
const double DRIVE_MAX_SPEED  = 85.0;   // % (leaves headroom for the heading correction)
const double DRIVE_MIN_SPEED  = 18.0;   // % never slower than this until arrived
const double DRIVE_ACCEL_STEP = 4.0;    // % per 10 ms loop (smaller = softer start, less slip/drift)
const double DRIVE_DECEL_GAIN = 2.7;    // slow-down curve: speed = MIN + GAIN * sqrt(remaining motor-degrees)
const double KP_HEAD          = 1.8;    // % per degree of heading error
const double KD_HEAD          = 2.0;    // damping of the heading correction
const double KI_HEAD          = 0.02;   // self-learning wheel balance (fraction per deg*sec)
const double HEAD_TRIM_MAX    = 0.15;   // max wheel imbalance it may learn (0.15 = 15 %)
const double HEAD_TRIM_INIT   = 0.00;   // start value
const double KI_HEAD_FAST     = 2.0;    // % per (deg*sec): fast integral inside ONE move
const double HEAD_I_MAX       = 6.0;    // % max of that integral
const double MAX_HEAD_CORR    = 25.0;   // % max steering correction (also limited to 6 + 0.4 x current power)
const double DRIVE_LEAD_INIT  = 0.06;   // sec: stops commanding this much BEFORE the target (coasting). Learned per direction.
const double DRIVE_LEAD_MAX   = 0.30;   // sec: learning limit
const double DIST_TOL_MM      = 5.0;    // "arrived" distance tolerance
const double DIST_FIX_MM      = 15.0;   // after stopping: only correct again if still off by MORE than this
const double DRIVE_FIX_SPEED  = 20.0;   // % speed of that one correction
const int    DRIVE_REST_MS    = 100;    // wait after stopping, before measuring

// --- Turn (Tieu Hoc 2 values) -----------------------------------------------
const double GYRO_SCALE       = 1.00;   // real angle / angle shown by gyro. If a "90" really turns 87 -> 87/90 = 0.967
const double TURN_MAX_SPEED   = 34.0;   // % top turning speed
const double TURN_MIN_SPEED   = 12.0;   // % crawl speed near the target
const double TURN_DECEL_GAIN  = 2.0;    // slow-down curve: speed = MIN + GAIN * sqrt(remaining degrees)
const double TURN_ACCEL_STEP  = 3.0;    // % per 10 ms loop (soft start)
const double KD_TURN          = 0.10;   // % per (deg/sec): extra braking while still rotating fast toward the target
const double TURN_TOL_DEG     = 1.0;    // the robot STOPS as soon as it is this close (or passes the target)
const double TURN_FIX_TOL_DEG = 1.0;    // after stopping: only correct again if still off by MORE than this
const double TURN_NUDGE_SPEED = 16.0;   // % speed of a correction "nudge"
const int    TURN_NUDGES      = 2;      // max number of nudges
const double TURN_LEAD_INIT   = 0.08;   // sec: stops commanding this much BEFORE the target (coasting). Learned per direction.
const double TURN_LEAD_MAX    = 0.25;   // sec: learning limit
const int    TURN_REST_MS     = 120;    // wait after stopping so inertia dies before measuring

// --- Start-up (Skyward uploaded numbers, time-based start-up) ------------------------
const int    PULL_MSEC        = 5000;   // start-up shooter pull-back (shooter may be fully released at power-on)
const int    SETTLE_MSEC      = 400;    // wait after the pull-back before the arm may move
const int    ARM_INIT_MS      = 1000;   // arm drives DOWN (reverse) by TIME to the bottom stop

// --- Arm (Skyward uploaded values) ------------------------------------------
const double ARM_UP_POS       = 470.0;  // arm raised position (degrees)
const double ARM_DOWN_POS     = 0.0;    // arm lowered position (degrees)
const double ARM_TOL_DEG      = 10.0;   // "arrived" tolerance
const int    ARM_UP_TIMEOUT_MS   = 4000;
const int    ARM_DOWN_TIMEOUT_MS = 6000;
const double ARM_UP_SPEED     = 100.0;

// --- Shooter (Skyward uploaded values, all by TIME) -------------------------
const int    RELEASE_MSEC     = 900;    // shooter releases (reverse) = the shot
const int    AFTER_SHOT_MSEC  = 100;    // pause between the shot and the pull-back
const int    RELOAD_MSEC      = 2500;   // pull-back after every shot, then HOLD
const int    SHOT_OUT_MS      = 200;    // time for the bag to fly out after the shot starts. The robot does NOT wait for the release or reload to finish. Shot too short = raise it (max 900)
const int    NEXT_MOVE_AFTER_FIRE_MS = 100;  // extra delay after that, then the robot drives to the next bag while the shooter reloads
const int    BAG2_WAIT_MS     = 200;    // color bag #2: stand still at the bag so the intake grabs it (was 500)
const bool   ARM_UP_FOR_SHOOT = true;   // the DK only shoots with the arm UP. true = raise the arm before a shot and keep it up

// --- Battery warning (WARNING ONLY: never stops or blocks anything) -----------
const int    LOW_BATTERY_PCT  = 70;     // same threshold as the DK battery alert (BATTERY_WARN_PCT)
const int    BATTERY_FLASHES  = 3;      // red flashes per warning
const int    BATTERY_REPEAT_MS = 10000; // while waiting for the start button: warn again every this many ms

// --- Plan helpers -------------------------------------------------------------
const int    STEP_PAUSE_MS    = 250;    // pause + label on the Brain screen BEFORE every action, so you can see which step is next (0 = off)
const bool   RECAL_FULL_GYRO  = false;  // false = after a turn only RE-ZERO the gyro (instant). true = full gyro recalibration (~2-3 s, robot must stand still)
const bool   RECAL_AFTER_TURN = true;   // after EVERY turnLeftDeg / turnRightDeg: re-zero the gyro. false = keep absolute heading
const double SPEED_SLOW       = 50.0;   // % preset speeds for driveSpeedNow
const double SPEED_MID        = 80.0;
const double SPEED_FAST       = 100.0;
// old fixed wheel speeds (not used by the route any more: the gyro now holds the robot along the wall)
const double BIAS_LEFT        = 80.0;   // % Skyward left motor (retain uploaded setting)
const double BIAS_RIGHT       = 100.0;  // % Skyward right motor
const double BIAS_COAST_S     = 0.05;   // sec: a distance move stops commanding this much BEFORE the target (coasting)
const double ARC_TURN_LEAD_S  = 0.06;   // sec: arc turn stops commanding this much BEFORE the angle (coasting)

// --- L4 #2 and #3 (numbers from dung_auto blocks) ------------------------------
// The moves themselves are in takeL4SecondThirdAndBag1(), in mm.
// L4 #2 and #3: turns and straight moves use the gyro. After L4 #3 the old dung_auto block moves are used.
const double L4_DRIVE_SPEED   = 80.0;  // % (blocks: set drive velocity 100)
const double L4_TOWER_SPEED   = 70.0;   // % of the normal L4 speed, ONLY for the 3 forward moves to the tower with a bag in the tray. Smaller = softer, the bag stays in
const double L4_1_ARM_SPEED   = 90.0;   // motor % of the arm going up, ONLY L4 #1 (100 threw the bag off the tower). Still thrown = try 85
const int    L4_ARM_HOLD_MS   = 500;    // L4 #2 and #3: arm waits at the top so the bag slides off (200 was too short: the bag was pulled back down)
const int    L4_PICK_WAIT_MS  = 300;    // L4 #2: stand still after driving into the bag so the intake grabs it
const int    L4_3_PICK_WAIT_MS = 600;   // L4 #3: same, but longer (300 was too short: the bag stayed on the field)
const double ARM_PRELIFT_DEG  = 0;  // the arm already rises to here WHILE the robot drives to the post (0 = off)
const int    L4_FAST_STALL_MS = 150;    // L4 moves: wheels blocked for this long = arrived at the tower
const double L4_1_FWD_MM      = 140.0;  // L4 #1: forward to the post after the left turn (ends early when it touches the tower)
const double TOWER_DIST_MM    = 300.0;  // robot center to tower center when it stands at the post (used to AIM at the tower for L4 #3)
const double L4_3_AIM_OFF     = 3.0;    // fine tune of that aim in degrees: + = more right, - = more left
const double L4_KP            = 2.5;    // % steering per degree in the straight L4 moves, unchanged
const int    L4_PAUSE_MS      = 60;     // short pause between the L4 moves (was 200)
const double ARM_CLEAR_DEG    = 300.0;  // the robot starts driving when the arm has come down to here (up = 460)
const double L4_ARM_UP_POS    = 460.0;  // arm height for L4 #2 and #3 (L4 #1 uses armUp(), which also stops at about 460)
const double L4_2_EXTRA_BACK  = 20.0;   // mm added to "L4#2 back 30" so the robot clears the tower before turning. Also added to the L4 #2 moves after it, so it still reaches the bag and the post
const double L4_2_TURN_DEG    = 19.0;   // right turn to L4 #2, REAL degrees by gyro (video 4: 20 was too far right and pushed the red bag next to L4 #3)
const double L4_2_TOWER_DIST  = 120.0;  // L4 #2: robot center to tower center at the post, in wheel mm (1 wheel mm is about 1.9 real mm on this robot)
const double L4_2_AIM_OFF     = 0.0;    // L4 #2: the robot aims at the tower like L4 #3. Fine tune in degrees: + = more right, - = more left
const double L4_2_CLEAR_BACK  = 20.0;   // L4 #2: mm further back after the pickup, so the turn does not hit the tower. The move to the tower gets longer by itself
const double L4_2_PUSH_MM     = 40.0;   // L4 #2: drives this much further than the calculated post position, so it really touches the tower
const double L4_3_TURN_DEG    = 66.0;   // right turn to L4 #3, REAL degrees by gyro (video 3: 68 caught the bag only with the right edge)
const double L4_3_CLEAR_BACK  = 40.0;   // mm further back after picking L4 #3, so the turn does not hit the tower. The same mm are added to the move to the post
const double L4_3_BACK_MM     = 75.0;   // straight back after L4 #2 is up, before the right turn to L4 #3. More = L4 #3 comes in further LEFT in the intake (60 caught it only with the right side)
const double L4_3_EXTRA_FWD_PICK = 20.0; // mm added to "fwd 80 pick" AND to the "back 80" after it: raise it if the robot stops short of L4 #3
const double L4_3_PUSH_MM     = 40.0;   // L4 #3: drives this much further than the calculated post position, so it really touches the tower
const double BAG1_EXTRA_BACK  = 15.0;   // mm added to "back 80" after L4 #3, because the robot now stands closer to the post
const int    L4_STALL_MS      = 300;    // wheels not moving for this long = pushed against something, go to the next step

// --- Color bags #1 and #2: drive straight along the wall -----------------------
// The wall is on the robot's LEFT. The gyro remembers the START direction, so START SQUARE TO THE WALL.
// Forward the nose and backward the tail leans the SAME tiny angle, so the robot does not swing (no curve) when it changes direction.
const double WALL_LEAN_DEG    = 1.5;    // degrees of lean while touching the wall. More = pushes harder but swings more. Was 4 forward / 2 backward
const double WALL_GAP_GAIN    = 0.08;   // extra degrees of lean per mm that the robot thinks it is away from the wall (0 = off)
const double WALL_LEAN_MAX    = 3.0;    // degrees: never leans more than this, also when it is away from the wall
const double WALL_LEAN_STEP   = 0.15;   // degrees per 10 ms: how fast the lean may change (smaller = softer change of direction)
const double WALL_IN_DEG      = 25.0;   // color bag #1: the RIGHT turn stops this many degrees BEFORE parallel (nose still toward the wall). Bigger = turns right LESS
const double WALL_IN_END_DEG  = 4.0;    // color bag #1: the nose still points this many degrees toward the wall at the end of that move
const double WALL_IN_SPEED    = 60.0;   // % speed of the forward move that brings the robot onto the wall
const double WALL_IN_STEER    = 20.0;   // % max steering in that move
const double BAG1_FWD_MM      = 150.0;  // mm forward to eat color bag #1; the nose straightens slowly during this move
const double WALL_TRIM_DEG    = 0.0;    // fine tune of "parallel to the wall": + = more right (away from the wall), - = more left
const double WALL_SPEED       = 95.0;   // % speed along the wall (was 90; steering now only slows one side down, so this keeps the same pace)
const double WALL_STEER_MAX   = 24.0;   // % max steering along the wall (10 was too weak: the wall friction turned the robot up to 10 degrees)
const double WALL_ACCEL_STEP  = 4.0;    // % per 10 ms: soft start in both directions, so the wheels do not slip and kick the robot off the wall
const double WALL_KP          = 4.0;    // % steering per degree of error
const double WALL_KD          = 0.5;    // % steering per degree/second: brakes the swing. Robot shakes left-right = lower WALL_KP first
const double WALL_KI          = 2.0;    // % steering per degree*second: removes the pull of the wall friction
const double WALL_I_MAX       = 8.0;    // % max of that part
const double WALL_IN_KP       = 2.5;    // steering of the move onto the wall (color bag #1), unchanged
const double BLOCK_TURN_SPEED = 50.0;   // % turn speed of the dung_auto block turns before color bag #1

// --- Plan numbers (Skyward uploaded values) ------------------------
const int    ARM_UP_SETTLE_MS = 100;    // pause right after the arm is up
const int    BACK_EXTRA_1_MS  = 500;   // shot #1: reverse time before firing. The robot must still MOVE when it fires: too long = it already stands at the yellow bar
const int    BACK_EXTRA_2_MS  = 500;   // shot #2: reverse time after SHOT2_BACK_CM, before firing
const int    BAG1_WAIT_MS     = 2000;  // shot #1: stands still BEFORE the reverse until red bag 1 is in the shooter. Fires without a bag = raise it, bag is in earlier = lower it
const double SHOT2_BACK_CM    = 12.0;  // shot #2: reverse distance before BACK_EXTRA_2_MS (was 40: the robot already stood at the yellow bar when it fired). Bag short = raise it, too far = lower it
const double BAG2_FWD_CM      = 32.0;  // forward to red bag 2 (was 40 from the yellow bar; after shot #1 the robot now stops before the bar)
const double SHOT12_SPEED     = 100.0; // % reverse speed of shots #1 and #2 (was 95)
const int    SECOND_SHOT_FWD_MS = 300; // short forward reposition BEFORE the backward run of shot #2
const double SPAM_FWD_CM      = 55.0;   // spam loop: forward distance
const double SPAM_BACK_CM     = 55.0;   // spam loop: back distance
const int    SPAM_FWD_EXTRA_MS  = 300;  // spam loop: extra raw forward time after the distance
const int    SPAM_BACK_EXTRA_MS = 200;  // spam loop: extra raw back time
const int    SPAM_DELAY_MS    = 80;     // spam loop: pause between the forward move and the back move
const int    SPAM_MAX_CYCLES  = 0;      // 0 = spam FOREVER (until FDown abort). Set e.g. 3 to limit the cycles
// --- Shoot while moving (STM): red bag 5 and all bags after it ------------------------
// The robot fires at STM_SHOOT_PERCENT of the old back distance, WHILE it is still reversing at full speed.
// Most bags fly over L3 = LOWER the percent. Most bags fall short (L2) = RAISE it. Change 2 or 3 at a time.
const int    STM_FIRST_BAG     = 5;     // first RED bag that is shot this way (1, 2 = on the field, 3, 4 = first two from the load zone). 999 = never, always the old way
const double STM_SHOOT_PERCENT = 68.0;  // % of SPAM_BACK_CM: 68 = 37 cm (was 76; fires earlier because the rubber bands are stronger now)
const int    STM_AFTER_FIRE_MS = 240;   // full speed for this long after the shot starts (the bag leaves after about 200), then a soft stop
const int    STM_REST_MS       = 120;   // stands still after the soft stop, before it drives forward (without it the tail swings)
const double STM_BACK_CM       = SPAM_BACK_CM * STM_SHOOT_PERCENT / 100.0;
const double STM_FWD_SPEED     = 75.0;  // % speed forward to the bag. 95 made the robot swing left-right; the shooter is reloading anyway, so no time is lost
const double STM_FWD_FIRST_CM  = 60.0;  // forward to red bag 5: from the yellow bar to the end wall (56) + a little push. Ends earlier when the robot is blocked
const double STM_FWD_MORE_CM   = 16.0;  // forward after an STM shot = STM_BACK_CM + this (it stops about 12 further than the shooting point). Robot does not touch the end wall = raise it
const int    STM_WAIT_MS       = 300;   // LOAD ZONE WAIT: stands still at the end wall this long before it reverses (was 770). The intake keeps pulling during the reverse. Fires without a bag = raise it
const double STM_CM_PER_S      = 33.5;  // measured speed along the wall (cm of this code per second)
const int    STM_START_MS      = 230;   // measured time lost while speeding up
// Steering along the wall ONLY in STM. Softer than WALL_KP etc.: those turned too hard and the robot swung left-right (videos 153957, 155154).
const double STM_KP            = 2.0;   // % steering per degree of error (WALL_KP = 4). Still swings = try 1.5
const double STM_KD            = 0.4;   // % steering per degree/second
const double STM_STEER_MAX     = 14.0;  // % max steering
const double STM_LEAN_DEG      = 2.0;   // degrees of lean toward the wall. Drifts away from the wall = try 2.5
const double STM_LEAN_STEP     = 0.04;  // degrees per 10 ms: how fast the lean may change
const double STM_ACCEL_STEP    = 3.0;   // % per 10 ms: soft start in both directions
const int    AUTO_TIME_LIMIT_MS = 0;    // spam loop stops starting new cycles after this time since START (0 = no limit; real match: 60000)

// --- Common -----------------------------------------------------------------
const int    LOOP_MS          = 10;     // control loop period
const int    MOVE_PAUSE_MS    = 120;    // pause after each move so the robot is still

// ============================================================
// STATE
// ============================================================
double headingBase = 0.0;     // real direction (from the START direction) that the gyro now calls 0
double targetHeading = 0.0;   // the ONE absolute heading the robot should hold (deg, + = clockwise)
double driveLead[2] = { DRIVE_LEAD_INIT, DRIVE_LEAD_INIT };   // learned coast time, [0] = forward, [1] = backward
double turnPeakOver = 0.0;       // how far the last turn went PAST the target (deg), for the Brain screen
double headTrim = HEAD_TRIM_INIT;                 // learned wheel balance (drive)
double turnLead[2] = { TURN_LEAD_INIT, TURN_LEAD_INIT };   // learned coast time, [0] = right/clockwise, [1] = left
bool   autoRunning = false;       // true while the full autonomous routine runs
bool   autoAborted = false;       // set when FDown is pressed during the routine: every later step is skipped
int    logRow = 2;            // rolling Brain-screen row for move results
bool   mechanicsDone = false;     // shooter pulled back + arm homed (runs ONCE per power-on)
bool   shooterLoaded = false;     // true = shooter pulled back and holding (tracked by the code, there is no sensor)

// ============================================================
// HELPERS
// ============================================================
double clampd(double v, double limit) {
  if (v > limit) return limit;
  if (v < -limit) return -limit;
  return v;
}

double signd(double v) { return (v >= 0.0) ? 1.0 : -1.0; }

// FDown pressed while the routine runs = ABORT (everything stops, remaining steps are skipped)
bool abortNow() {
  if (autoRunning && Controller.ButtonFDown.pressing()) { autoAborted = true; }
  return autoAborted;
}

double heading() { return BrainInertial.rotation(degrees) * GYRO_SCALE; }

// Motor degrees per mm of robot travel
double degPerMM() { return 360.0 * DRIVE_GEAR_RATIO / WHEEL_TRAVEL_MM; }

void stopDrive() {
  DL.stop(brake);
  DR.stop(brake);
}

// wait until the gyro stops changing (robot really still), at least minMs, at most maxMs
void waitStill(int minMs, int maxMs) {
  wait(minMs, msec);
  double prev = heading();
  int t = 0;
  while (t < maxMs) {
    wait(30, msec);
    double h = heading();
    if (fabs(h - prev) < 0.15) break;
    prev = h;
    t += 30;
  }
}

// Same velocity ratio for both sides; if either side is over 100 %, scale BOTH (keeps the path straight)
void setDrive(double l, double r) {
  double m = fmax(fabs(l), fabs(r));
  if (m > 100.0) { l = l * 100.0 / m; r = r * 100.0 / m; }
  DL.setVelocity(l, percent);
  DR.setVelocity(r, percent);
  DL.spin(forward);
  DR.spin(forward);
}

// row 7: what the robot has learned so far (copy these into the *_INIT constants to start the next run already tuned)
void showLearned() {
  Brain.Screen.setCursor(7, 1);
  Brain.Screen.print("L D%.2f/%.2f T%.2f/%.2f b%.3f   ", driveLead[0], driveLead[1], turnLead[0], turnLead[1], headTrim);
}

void logDrive(double mm, double errMM, double errHead) {
  Brain.Screen.setCursor(logRow, 1);
  Brain.Screen.print("DRV %5.0f d%.0f h%.1f      ", mm, errMM, errHead);
  logRow++; if (logRow > 6) logRow = 2;
  showLearned();
}

void logTurn(double angle, double err, int ms) {
  Brain.Screen.setCursor(logRow, 1);
  Brain.Screen.print("TRN %4.0f e%.1f ov%.1f %dms  ", angle, err, turnPeakOver, ms);
  logRow++; if (logRow > 6) logRow = 2;
  showLearned();
}

// ============================================================
// SETUP: gyro calibration + zero
// ============================================================
void zeroHeading() {
  BrainInertial.setRotation(0.0, degrees);
  targetHeading = 0.0;
}

void initDrive() {
  DL.setStopping(brake);
  DR.setStopping(brake);
  DL.setMaxTorque(100.0, percent);
  DR.setMaxTorque(100.0, percent);
  DL.setVelocity(0.0, percent);
  DR.setVelocity(0.0, percent);
  DL.stop();
  DR.stop();
}

// ------------------------------------------------------------
// START-UP SEQUENCE   PURPLE -> YELLOW (blinking) -> GREEN
//   PURPLE : 1) shooter pulled back BY TIME, hold, settle (arm does NOT move until this is done)
//            2) arm drives DOWN by time to the bottom stop, holds, that spot = 0       (runs ONCE per power-on)
//   YELLOW (blinking): reset every motor angle to 0, calibrate gyro (robot must be still), verify
//   GREEN  : only when the checks above are OK.
//   RED blinking = something failed (see Brain screen). Press EUp on the controller to retry.
// ------------------------------------------------------------
void blinkWait(int ms, color c1, color c2) {
  int t = 0;
  bool f = false;
  while (t < ms) {
    TouchLED10.setColor(f ? c1 : c2);
    f = !f;
    wait(200, msec);
    t += 200;
  }
}

// LOW BATTERY = quick RED flashes + a line on the Brain screen, then everything carries on as normal.
// Only called while the robot is idle (never during the start-up sequence or the auto), so it never delays a move.
// returns true if the battery is low. restoreColor = LED colour to go back to after the flashes.
bool batteryWarn(color restoreColor) {
  int pct = (int)Brain.Battery.capacity();
  if (pct > LOW_BATTERY_PCT) { return false; }
  Brain.Screen.setCursor(8, 1);
  Brain.Screen.print("LOW BATTERY %d%% - charge!  ", pct);
  for (int i = 0; i < BATTERY_FLASHES; i++) {
    TouchLED10.setColor(red);   wait(150, msec);
    TouchLED10.setColor(black); wait(150, msec);
  }
  TouchLED10.setColor(restoreColor);
  return true;
}

// returns true only if every check passed
bool startupSequence() {
  // ---------- PHASE 1 : PURPLE (mechanics, once) ----------
  TouchLED10.setColor(purple);
  Brain.Screen.clearScreen();

  if (!mechanicsDone) {
    Brain.Screen.setCursor(1, 1); Brain.Screen.print("1/3 Shooter pull-back (timed)...");

    DL.stop(); DR.stop(); shoot.stop(); intake.stop(); arm.stop();
    DL.setStopping(brake); DR.setStopping(brake);
    shoot.setStopping(brake); arm.setStopping(brake); intake.setStopping(coast);
    shoot.setMaxTorque(100.0, percent); arm.setMaxTorque(100.0, percent);
    intake.setMaxTorque(100.0, percent);
    shoot.setVelocity(100.0, percent); arm.setVelocity(100.0, percent); intake.setVelocity(100.0, percent);

    shoot.spin(forward);
    blinkWait(PULL_MSEC, purple, black);         // LED keeps blinking while it pulls
    shoot.stop(hold);
    wait(SETTLE_MSEC, msec);
    shooterLoaded = true;
    Brain.Screen.setCursor(2, 1); Brain.Screen.print("Shooter pulled back + holding");

    Brain.Screen.setCursor(3, 1); Brain.Screen.print("2/3 Arm down to bottom...");
    arm.setPosition(0.0, degrees);
    arm.spin(reverse);                           // DOWN (same as the DK calibrateAll)
    wait(ARM_INIT_MS, msec);
    arm.stop(hold);
    wait(300, msec);
    double armTravel = fabs(arm.position(degrees));
    arm.setPosition(0.0, degrees);               // bottom = 0
    Brain.Screen.setCursor(4, 1);
    if (armTravel < 20.0) { Brain.Screen.print("WARNING: arm did not move"); }
    else                  { Brain.Screen.print("Arm at bottom (%.0f deg), set to 0", armTravel); }
    mechanicsDone = true;
  }

  // ---------- PHASE 2 : YELLOW BLINKING ----------
  Brain.Screen.setCursor(5, 1); Brain.Screen.print("3/3 Reset + gyro (stay still)");
  TouchLED10.setColor(yellow);
  blinkWait(600, yellow, black);                 // robot settles before the gyro starts

  // every motor angle = 0
  arm.setPosition(0.0, degrees);
  DL.setPosition(0.0, degrees);
  DR.setPosition(0.0, degrees);
  shootMotorA.setPosition(0.0, degrees);
  shootMotorB.setPosition(0.0, degrees);
  intake.setPosition(0.0, degrees);
  DL.setVelocity(0.0, percent);
  DR.setVelocity(0.0, percent);

  // gyro
  BrainInertial.calibrate();
  bool f = false;
  int guard = 0;
  while (BrainInertial.isCalibrating() && guard < 200) {   // max ~10 s
    TouchLED10.setColor(f ? yellow : black);
    f = !f;
    wait(250, msec);
    guard++;
  }
  zeroHeading();
  blinkWait(400, yellow, black);

  // ---------- VERIFY ----------
  bool okGyro  = (guard < 200) && fabs(BrainInertial.rotation(degrees)) < 0.5;
  bool okDrive = fabs(DL.position(degrees)) < 5.0 && fabs(DR.position(degrees)) < 5.0;

  Brain.Screen.clearScreen();
  Brain.Screen.setCursor(1, 1); Brain.Screen.print("Shooter (timed): pulled back");
  Brain.Screen.setCursor(2, 1); Brain.Screen.print("Arm (timed)    : homed");
  Brain.Screen.setCursor(3, 1); Brain.Screen.print("Gyro zero      : %s", okGyro ? "OK" : "FAIL");
  Brain.Screen.setCursor(4, 1); Brain.Screen.print("Drive encoders : %s", okDrive ? "OK" : "FAIL");
  return okGyro && okDrive;
}

// repeat until OK. On failure: RED blinking, press EUp to retry. GREEN only when all OK.
void startupUntilReady() {
  while (!startupSequence()) {
    Brain.Screen.setCursor(6, 1); Brain.Screen.print("Press EUp to retry");
    while (!Controller.ButtonEUp.pressing()) { blinkWait(400, red, black); }
    while (Controller.ButtonEUp.pressing()) { wait(20, msec); }
  }
  Brain.Screen.setCursor(6, 1); Brain.Screen.print("ALL OK - READY");
  TouchLED10.setColor(green);
}

// ============================================================
// DRIVE STRAIGHT  (+mm forward, -mm backward) - holds targetHeading
// ============================================================
// One pass toward targetDeg (motor-degrees from the position set at the start of the move).
// Slows down smoothly to DRIVE_MIN_SPEED (both wheels keep moving), then cuts power + brakes when it is inside the
// tolerance, passes the target, or is "close enough that coasting would finish the job" (lead = learned coast time).
// stopRate (out) = speed toward the target when it stopped (motor-deg/sec), stopPos (out) = position then.
void drivePass(double targetDeg, double maxSpeed, int timeoutMs, double lead, double* stopRate, double* stopPos) {
  const double tolDeg = DIST_TOL_MM * degPerMM();
  const int N = 5;                                    // speeds are measured over 5 loops = no noise
  double hist[N];
  double posHist[N];
  const double pos0 = (DL.position(degrees) + DR.position(degrees)) / 2.0;
  for (int i = 0; i < N; i++) { hist[i] = targetHeading - heading(); posHist[i] = pos0; }
  int    idx      = 0;
  double lastPower = 0.0;
  double headI    = 0.0;                              // fast heading integral (this move only)
  int    t        = 0;
  const double dir = signd(targetDeg - pos0);
  *stopRate = 0.0;
  *stopPos  = pos0;

  while (t < timeoutMs) {
    if (abortNow()) break;
    double pos     = (DL.position(degrees) + DR.position(degrees)) / 2.0;
    double err     = targetDeg - pos;
    double headErr = targetHeading - heading();

    double rate = (pos - posHist[idx]) * 1000.0 / (LOOP_MS * N);   // motor-deg/sec
    posHist[idx] = pos;
    double approach = rate * dir;                                  // + = moving toward the target

    double leadDeg = (approach > 0.0) ? approach * lead : 0.0;     // how far it will still coast
    if (fabs(err) <= tolDeg + leadDeg || err * dir < 0.0) {        // arrived / coast will finish it / passed -> STOP
      *stopRate = (approach > 0.0) ? approach : 0.0;
      *stopPos  = pos;
      break;
    }

    // distance: constant-deceleration curve that reaches DRIVE_MIN_SPEED exactly at the tolerance edge
    double remaining = fmax(0.0, fabs(err) - tolDeg);
    double power = dir * fmin(maxSpeed, DRIVE_MIN_SPEED + DRIVE_DECEL_GAIN * sqrt(remaining));
    // soft start: limit how fast the power may GROW (slowing down is never limited)
    if (fabs(power) > fabs(lastPower) + DRIVE_ACCEL_STEP) power = dir * (fabs(lastPower) + DRIVE_ACCEL_STEP);
    lastPower = power;

    // heading: PD on the gyro (corr > 0 turns the robot clockwise)
    double headRate = (headErr - hist[idx]) / N;           // deg per loop
    hist[idx] = headErr;
    idx = (idx + 1) % N;

    // (a) slow self-learning wheel balance, proportional to the signed power (forward AND backward)
    if (fabs(headErr) < 6.0) {
      headTrim = clampd(headTrim + KI_HEAD * headErr * signd(power) * (LOOP_MS / 1000.0), HEAD_TRIM_MAX);
      // (b) fast integral for THIS move: removes what is left, even at low speed near the end
      headI = clampd(headI + KI_HEAD_FAST * headErr * (LOOP_MS / 1000.0), HEAD_I_MAX);
    }
    double corr = KP_HEAD * headErr + KD_HEAD * headRate + headI + headTrim * power;
    corr = clampd(corr, fmin(MAX_HEAD_CORR, 6.0 + 0.4 * fabs(power)));

    setDrive(power + corr, power - corr);

    wait(LOOP_MS, msec);
    t += LOOP_MS;
  }
  stopDrive();
}

void driveStraight(double mm, double maxSpeed = DRIVE_MAX_SPEED) {
  const double targetDeg = mm * degPerMM();
  const int    li  = (mm >= 0.0) ? 0 : 1;                 // which direction's learned lead to use
  const double dir = signd(mm);
  double stopRate = 0.0, stopPos = 0.0;

  DL.setPosition(0.0, degrees);
  DR.setPosition(0.0, degrees);

  drivePass(targetDeg, maxSpeed, 1500 + (int)(fabs(mm) * 5.0), driveLead[li], &stopRate, &stopPos);
  if (autoAborted) return;
  wait(DRIVE_REST_MS, msec);

  double pos = (DL.position(degrees) + DR.position(degrees)) / 2.0;

  // learn how far the robot still travels after the stop command in THIS direction
  if (stopRate > 60.0) {
    double coast = (pos - stopPos) * dir;
    double measured = clampd(coast / stopRate, DRIVE_LEAD_MAX);
    if (measured < 0.0) measured = 0.0;
    driveLead[li] = 0.5 * driveLead[li] + 0.5 * measured;
  }

  // at most ONE correction, only if clearly off (undershoot only: backing up after an overshoot just makes it wobble)
  double err = targetDeg - pos;
  if (err * dir > DIST_FIX_MM * degPerMM()) {
    drivePass(targetDeg, DRIVE_FIX_SPEED, 700, 0.0, &stopRate, &stopPos);
    wait(DRIVE_REST_MS, msec);
    err = targetDeg - (DL.position(degrees) + DR.position(degrees)) / 2.0;
  }
  logDrive(mm, err / degPerMM(), targetHeading - heading());
  wait(MOVE_PAUSE_MS, msec);
}

void driveForward(double mm)  { driveStraight(fabs(mm)); }
void driveBackward(double mm) { driveStraight(-fabs(mm)); }

// ============================================================
// TURN TO ABSOLUTE ANGLE  (0 = start direction, + = clockwise / right)
// ============================================================
// One pass toward "angle". It STOPS commanding as soon as the robot is inside the tolerance, passes the
// target, or is "close enough that coasting will finish the job" (lead = learned coast time x turning speed).
// It never reverses to brake; it only takes power away while rotating fast.
// stopRate (out) = turning speed toward the target when it stopped (deg/sec), stopHeading (out) = heading then.
int turnNudges = TURN_NUDGES;         // the L4 part sets this to 0: the weak nudges only cost time there
void turnPass(double angle, double maxSpeed, int timeoutMs, double lead, double* stopRate, double* stopHeading) {
  const int N = 5;                    // turning speed is measured over 5 loops (50 ms) = no noise from the gyro
  double hist[N];
  for (int i = 0; i < N; i++) hist[i] = heading();
  int    idx     = 0;
  double lastPow = 0.0;
  int    t       = 0;
  int    stuck   = 0;
  const double dir = signd(angle - heading());
  *stopRate = 0.0;
  *stopHeading = heading();

  while (t < timeoutMs) {
    if (abortNow()) break;
    double h   = heading();
    double err = angle - h;

    double rate = (h - hist[idx]) * 1000.0 / (LOOP_MS * N);   // deg/sec, + = clockwise
    hist[idx] = h;
    idx = (idx + 1) % N;
    double approach = rate * dir;                              // + = rotating toward the target

    if (t > 300 && fabs(rate) < 3.0) { stuck += LOOP_MS; } else { stuck = 0; }
    if (turnNudges == 0 && stuck >= 60 && fabs(err) < 4.0) break;   // L4 part: close enough, the next straight move removes the rest
    if (stuck >= 250) break;                                   // blocked by something: do not keep pushing

    double leadDeg = (approach > 0.0) ? approach * lead : 0.0; // how far it will still coast
    if (fabs(err) <= TURN_TOL_DEG + leadDeg || err * dir < 0.0) {   // arrived / coast will finish it / passed -> stop
      *stopRate = (approach > 0.0) ? approach : 0.0;
      *stopHeading = h;
      break;
    }

    double over = -err * dir;                                  // + = already past the target
    if (over > turnPeakOver) turnPeakOver = over;
    double mag = fmin(maxSpeed, TURN_MIN_SPEED + TURN_DECEL_GAIN * sqrt(fmax(0.0, fabs(err) - TURN_TOL_DEG)));
    if (approach > 0.0) mag -= KD_TURN * approach;             // extra braking, never below the crawl speed
    mag = fmax(fmin(TURN_MIN_SPEED, maxSpeed), mag);
    double power = dir * mag;

    // soft start only (never slows the way down)
    if (fabs(power) > fabs(lastPow) + TURN_ACCEL_STEP) power = dir * (fabs(lastPow) + TURN_ACCEL_STEP);
    lastPow = power;

    setDrive(power, -power);                                   // + power = clockwise

    wait(LOOP_MS, msec);
    t += LOOP_MS;
  }
  stopDrive();
}

void turnTo(double angle, double maxSpeed = TURN_MAX_SPEED) {
  targetHeading = angle;
  const int startMs = (int)Brain.Timer.time(msec);

  double err0 = angle - heading();
  const int li = (err0 >= 0.0) ? 0 : 1;                        // which direction's learned lead to use
  const double dir = signd(err0);
  double stopRate = 0.0, stopHeading = heading();
  turnPeakOver = 0.0;

  turnPass(angle, maxSpeed, 1200 + (int)(fabs(err0) * 20.0), turnLead[li], &stopRate, &stopHeading);
  if (autoAborted) return;
  waitStill(turnNudges == 0 ? 60 : TURN_REST_MS, 300);
  if (-(angle - heading()) * dir > turnPeakOver) turnPeakOver = -(angle - heading()) * dir;

  // learn how far the robot coasts after stopping in THIS direction (right and left turns can differ)
  if (stopRate > 15.0) {
    double coast = (heading() - stopHeading) * dir;            // degrees it travelled after the stop command
    double measured = clampd(coast / stopRate, TURN_LEAD_MAX);
    if (measured < 0.0) measured = 0.0;
    turnLead[li] = 0.4 * turnLead[li] + 0.6 * measured;
  }

  // a few short slow nudges, only if clearly off - never a long hunt
  for (int i = 0; i < turnNudges; i++) {
    if (fabs(angle - heading()) <= TURN_FIX_TOL_DEG) break;
    double r2, h2;
    turnPass(angle, TURN_NUDGE_SPEED, 250, 0.0, &r2, &h2);
    waitStill(TURN_REST_MS, 300);
  }
  logTurn(angle, angle - heading(), (int)Brain.Timer.time(msec) - startMs);
}

void turnRight(double deg) { turnTo(targetHeading + fabs(deg)); }
void turnLeft(double deg)  { turnTo(targetHeading - fabs(deg)); }

// ============================================================
// PLAN BUILDING BLOCKS  (intake, arm, shooter, timed / raw / arc moves)
// ============================================================
double driveSpeedNow = DRIVE_MAX_SPEED;   // "set motor speed" of the plan (used by goFwd / goBack / fwdTime / backTime)
bool   intakeWanted  = false;             // intake should be running (shooting pauses it, then it resumes)
bool   armIsUp       = false;
int    autoStartMs   = 0;
int    stepNo        = 0;

void autoStatus(const char* what) {
  Brain.Screen.setCursor(1, 1);
  Brain.Screen.print("AUTO %-20s", what);
}

// ---- delay (can be aborted) ----
void pauseMs(int ms = STEP_PAUSE_MS) {
  int t = 0;
  while (t < ms && !abortNow()) { wait(20, msec); t += 20; }
}

// Label + pause before an action: the step name stays on Brain line 1 so you know exactly which action is running.
void stepPause(const char* label, int ms = STEP_PAUSE_MS) {
  if (autoAborted) return;
  stepNo++;
  Brain.Screen.setCursor(1, 1);
  Brain.Screen.print("#%02d %-22s", stepNo, label);
  pauseMs(ms);
}

// ---- intake ----
void intakeOn()  { intakeWanted = true;  intake.setVelocity(100.0, percent); intake.spin(forward); }
void intakeOff() { intakeWanted = false; intake.stop(); }
void intakeReverse() { intake.setVelocity(100.0, percent); intake.spin(reverse); }   // spits out; intakeOn() / intakeOff() afterwards

// ---- arm (same as the DK RUp / RDown: by position) ----
void arm_moveTo(double pos, double speed, int timeoutMs) {
  arm.setVelocity(speed, percent);
  arm.spinToPosition(pos, degrees, false);
  int t = 0;
  while (fabs(arm.position(degrees) - pos) > ARM_TOL_DEG && t < timeoutMs && !abortNow()) { wait(10, msec); t += 10; }
}

void armUp(double speed = ARM_UP_SPEED) {                                   // RUp: go up and HOLD
  if (autoAborted) return;
  arm_moveTo(ARM_UP_POS, speed, ARM_UP_TIMEOUT_MS);
  arm.stop(hold);
  armIsUp = true;
}

void armDown() {                                 // RDown: back to 0 deg and HOLD there
  if (autoAborted) return;
  arm_moveTo(ARM_DOWN_POS, 100.0, ARM_DOWN_TIMEOUT_MS);
  arm.setStopping(hold);
  arm.setVelocity(100.0, percent);
  arm.spinToPosition(0.0, degrees, false);       // actively keep it at 0 (brake alone lets it creep)
  armIsUp = false;
}

// Start lowering the arm and return as soon as it is clear, so the robot can already drive.
void armDownStart() {
  if (autoAborted) return;
  arm.setStopping(hold);
  arm.setVelocity(100.0, percent);
  arm.spinToPosition(ARM_DOWN_POS, degrees, false);
  int t = 0;
  while (arm.position(degrees) > ARM_CLEAR_DEG && t < 1500 && !abortNow()) { wait(10, msec); t += 10; }
  armIsUp = false;
}
void armDownWait() {                             // the arm must be down before the next L4 comes in
  int t = 0;
  while (arm.position(degrees) > ARM_DOWN_POS + ARM_TOL_DEG && t < 3000 && !abortNow()) { wait(10, msec); t += 10; }
}

int atBagMs = 0;                                 // when the robot arrived at the last bag (Brain timer)
int lastShotMs = 0;                              // when the last shot started (Brain timer)
// ---- Shooter: Skyward async release/reload; Skyward's OWN timed values ----
// Worker runs in parallel with the main drive loop. The next shot waits for a full reload.
volatile bool shooterRequest = false;
volatile bool shooterBusy = false;

int shooterBackground() {
  while (!autoAborted) {
    if (!shooterRequest) { wait(10, msec); continue; }
    shooterRequest = false;
    shoot.setVelocity(100.0, percent);
    shoot.spin(reverse);  // RELEASE / FIRE
    int elapsed = 0;
    while (elapsed < RELEASE_MSEC && !abortNow()) { wait(10, msec); elapsed += 10; }
    if (autoAborted) break;
    shoot.stop(coast);
    shooterLoaded = false;
    elapsed = 0;
    while (elapsed < AFTER_SHOT_MSEC && !abortNow()) { wait(10, msec); elapsed += 10; }
    if (autoAborted) break;
    shoot.setVelocity(100.0, percent);
    shoot.spin(forward);  // RELOAD
    elapsed = 0;
    while (elapsed < RELOAD_MSEC && !abortNow()) { wait(10, msec); elapsed += 10; }
    if (autoAborted) break;
    shoot.stop(hold);
    shooterLoaded = true;
    shooterBusy = false;
  }
  shoot.stop(hold);
  shooterBusy = false;
  return 0;
}

// ---- driving along the wall (wall on the LEFT side) ----
// gyro heading when the robot is parallel to the wall: 90 degrees left of the START direction
double wallHeading() { return -90.0 + WALL_TRIM_DEG - headingBase; }
bool wallReverse = false;                        // true = keep reversing along the wall while the shooter works

double shotSpeed = WALL_SPEED;                   // % reverse speed of the old-way shots
double wallLean = 0.0;                           // lean it aims for now: + = nose toward the wall, - = tail toward the wall
double wallGap  = 15.0;                          // mm the robot thinks it is away from the wall (wheels + gyro)
double wallI    = 0.0;                           // learned steering against the wall friction (this move only)
double wallPos  = 0.0;                           // wheel position at the last step
double wallHist[5];                              // last 5 headings, to measure the turning speed
int    wallIdx  = 0;
bool   wallSoft = false;                         // true = STM steering (STM_KP ...), false = the old steering (WALL_KP ...)

// Call before every move along the wall. Also sets both wheel positions to 0.
void wallStart() {
  DL.setPosition(0.0, degrees);
  DR.setPosition(0.0, degrees);
  wallPos = 0.0;
  wallI   = 0.0;
  wallLean = clampd(wallHeading() - heading(), wallSoft ? STM_LEAN_DEG : WALL_LEAN_MAX);   // start from the angle the robot has now
  for (int i = 0; i < 5; i++) wallHist[i] = heading();
  wallIdx = 0;
}

// One control step along the wall (every 10 ms). dir +1 = forward, -1 = backward, p = speed %.
void wallSteer(double dir, double p) {
  const double h    = heading();
  const double pos  = (DL.position(degrees) + DR.position(degrees)) / 2.0;
  const double step = (pos - wallPos) / degPerMM();                      // mm since the last step, - = backward
  wallPos = pos;

  // how far from the wall: gets smaller when the leading end points toward the wall
  wallGap -= step * sin((wallHeading() - h) * 0.01745329);
  wallGap = fmin(30.0, fmax(0.0, wallGap));

  // the end that drives in front leans toward the wall, a little more if the robot is away from it
  const double want = dir * (wallSoft ? STM_LEAN_DEG : fmin(WALL_LEAN_MAX, WALL_LEAN_DEG + WALL_GAP_GAIN * wallGap));
  wallLean += clampd(want - wallLean, wallSoft ? STM_LEAN_STEP : WALL_LEAN_STEP);

  const double rate = (h - wallHist[wallIdx]) * 1000.0 / (LOOP_MS * 5);  // degrees per second
  wallHist[wallIdx] = h;
  wallIdx = (wallIdx + 1) % 5;

  const double err = wallHeading() - wallLean - h;                       // + = has to turn right
  if (fabs(step) > 0.5 && fabs(err) < 6.0) wallI = clampd(wallI + WALL_KI * err * (LOOP_MS / 1000.0), WALL_I_MAX);
  const double corr = clampd((wallSoft ? STM_KP : WALL_KP) * err - (wallSoft ? STM_KD : WALL_KD) * rate + wallI,
                             fmin(wallSoft ? STM_STEER_MAX : WALL_STEER_MAX, 4.0 + 0.25 * p));

  // steer by slowing ONE side down: the motors have no power left to go faster than p
  double l = dir * p + corr, r = dir * p - corr;
  l -= dir * fabs(corr);
  r -= dir * fabs(corr);
  setDrive(l, r);
}

void shootAndReload() {
  if (autoAborted) return;
  autoStatus("SHOOT ASYNC");
  if (ARM_UP_FOR_SHOOT && !armIsUp) armUp();
  while ((shooterBusy || !shooterLoaded) && !abortNow()) { if (wallReverse) wallSteer(-1.0, shotSpeed); wait(10, msec); }
  if (autoAborted) return;
  shooterBusy = true;
  intake.stop();
  shooterRequest = true;
  const int shotMs = (int)Brain.Timer.time(msec);
  lastShotMs = shotMs;
  while ((int)Brain.Timer.time(msec) - shotMs < SHOT_OUT_MS && !abortNow()) { if (wallReverse) wallSteer(-1.0, shotSpeed); wait(10, msec); }
  if (autoAborted) return;
  pauseMs(NEXT_MOVE_AFTER_FIRE_MS);
  if (!autoAborted && intakeWanted) intakeOn();
}

// ---- drive helpers (cm) ----
void goFwd(double cm)  { if (!autoAborted) driveStraight( fabs(cm) * 10.0, driveSpeedNow); }
void goBack(double cm, double speed = -1.0) { if (!autoAborted) driveStraight(-fabs(cm) * 10.0, speed < 0.0 ? driveSpeedNow : speed); }

// Timed move with FIXED wheel speeds (signed %, + = forward). ramps up softly.
// holdHeading = true: gyro keeps it straight (use for "go straight"); false: raw speeds (wall squaring / arcs).
void moveTimed(int ms, double leftPct, double rightPct, bool holdHeading) {
  if (autoAborted) return;
  double cl = 0.0, cr = 0.0;
  int t = 0;
  while (t < ms && !abortNow()) {
    cl += clampd(leftPct  - cl, DRIVE_ACCEL_STEP);
    cr += clampd(rightPct - cr, DRIVE_ACCEL_STEP);
    double l = cl, r = cr;
    if (holdHeading) {
      double p = (cl + cr) / 2.0;
      double corr = KP_HEAD * (targetHeading - heading()) + headTrim * p;
      corr = clampd(corr, fmin(MAX_HEAD_CORR, 6.0 + 0.4 * fabs(p)));
      l += corr; r -= corr;
    }
    setDrive(l, r);
    wait(LOOP_MS, msec);
    t += LOOP_MS;
  }
  stopDrive();
  wait(DRIVE_REST_MS, msec);
  if (!holdHeading) targetHeading = heading();   // after a raw move the robot's heading is whatever it is now
}

void fwdTime(int ms)                { moveTimed(ms,  driveSpeedNow,  driveSpeedNow, true); }   // gyro straight
void backTime(int ms)               { moveTimed(ms, -driveSpeedNow, -driveSpeedNow, false); }  // raw (wall)

// Curved move: fixed wheel speeds until the average wheel travel reaches cm. + = forward.
void arcCm(double cm, double leftPct, double rightPct) {
  if (autoAborted) return;
  DL.setPosition(0.0, degrees);
  DR.setPosition(0.0, degrees);
  const double targetDeg = fabs(cm) * 10.0 * degPerMM();
  double cl = 0.0, cr = 0.0;
  int t = 0;
  const int timeoutMs = 1500 + (int)(fabs(cm) * 60.0);
  while (t < timeoutMs && !abortNow()) {
    double pos = fabs(DL.position(degrees) + DR.position(degrees)) / 2.0;
    if (pos >= targetDeg) break;
    cl += clampd(leftPct  - cl, DRIVE_ACCEL_STEP);
    cr += clampd(rightPct - cr, DRIVE_ACCEL_STEP);
    setDrive(cl, cr);
    wait(LOOP_MS, msec);
    t += LOOP_MS;
  }
  stopDrive();
  wait(DRIVE_REST_MS, msec);
  targetHeading = heading();                     // the arc changed the heading on purpose
}

// Distance move with FIXED wheel speeds (leftPct / rightPct, magnitudes), no gyro correction.
// cm > 0 = forward, cm < 0 = backward (same wheel ratio both ways). Soft start, brakes at the end.
void rawMoveCm(double cm, double leftPct, double rightPct) {
  if (autoAborted) return;
  DL.setPosition(0.0, degrees);
  DR.setPosition(0.0, degrees);
  const double dir = signd(cm);
  const double targetDeg = fabs(cm) * 10.0 * degPerMM();
  const int N = 5;
  double posHist[N];
  for (int i = 0; i < N; i++) posHist[i] = 0.0;
  int idx = 0;
  double cl = 0.0, cr = 0.0;
  int t = 0;
  const int timeoutMs = 1500 + (int)(fabs(cm) * 60.0);
  while (t < timeoutMs && !abortNow()) {
    double pos = fabs(DL.position(degrees) + DR.position(degrees)) / 2.0;
    double rate = (pos - posHist[idx]) * 1000.0 / (LOOP_MS * N);   // motor-deg/sec toward the target
    posHist[idx] = pos;
    idx = (idx + 1) % N;
    if (pos + fmax(0.0, rate) * BIAS_COAST_S >= targetDeg) break;
    cl += clampd(dir * leftPct  - cl, DRIVE_ACCEL_STEP);
    cr += clampd(dir * rightPct - cr, DRIVE_ACCEL_STEP);
    setDrive(cl, cr);
    wait(LOOP_MS, msec);
    t += LOOP_MS;
  }
  stopDrive();
  wait(DRIVE_REST_MS, msec);
  targetHeading = heading();                     // heading is whatever it is now
}
void biasMoveCm(double cm)    { rawMoveCm(cm, BIAS_LEFT, BIAS_RIGHT); }
void biasFwd(double cm)       { biasMoveCm( fabs(cm)); }
void biasBack(double cm)      { biasMoveCm(-fabs(cm)); }
void biasBackTime(int ms)     { moveTimed(ms, -BIAS_LEFT, -BIAS_RIGHT, false); }   // raw timed back

// Keep reversing along the wall (gyro) through distance, timed travel, and firing.
void continuousBackShoot(double cm, int extraMs) {
  if (autoAborted) return;
  wallStart();
  double p = 0.0;
  const double targetDeg = fabs(cm) * 10.0 * degPerMM();
  const int timeoutMs = 1500 + (int)(fabs(cm) * 60.0);
  int t = 0;
  while (!abortNow() && t < timeoutMs) {
    double travel = (fabs(DL.position(degrees)) + fabs(DR.position(degrees))) / 2.0;
    if (travel >= targetDeg) break;
    p = fmin(p + WALL_ACCEL_STEP, shotSpeed);
    wallSteer(-1.0, p);
    wait(LOOP_MS, msec); t += LOOP_MS;
  }
  if (abortNow() || t >= timeoutMs) { autoAborted = true; stopDrive(); return; }
  t = 0;
  while (!abortNow() && t < extraMs) { p = fmin(p + WALL_ACCEL_STEP, shotSpeed); wallSteer(-1.0, p); wait(LOOP_MS, msec); t += LOOP_MS; }
  wallReverse = true;
  if (!autoAborted) shootAndReload();
  wallReverse = false;
  stopDrive();
  targetHeading = heading();
}

// Shoot while moving: fire at cm while reversing at full speed, no extra reverse and no stop.
// If the shooter is still reloading or the bag is not in it yet, the robot waits at the bag first, so the shot always comes at the same distance.
void stmBackShoot(double cm) {
  if (autoAborted) return;
  const int backMs   = STM_START_MS + (int)(cm * 1000.0 / STM_CM_PER_S);   // drive time to the shooting point
  const int reloadMs = RELEASE_MSEC + AFTER_SHOT_MSEC + RELOAD_MSEC + 50;
  while (!shooterLoaded && (int)Brain.Timer.time(msec) + backMs < lastShotMs + reloadMs && !abortNow()) wait(10, msec);   // shooter
  while ((int)Brain.Timer.time(msec) < atBagMs + STM_WAIT_MS && !abortNow()) wait(10, msec);                              // bag: LOAD ZONE WAIT
  if (autoAborted) return;
  wallSoft = true;
  wallStart();
  double p = 0.0;
  const double targetDeg = fabs(cm) * 10.0 * degPerMM();
  const int timeoutMs = 1500 + (int)(fabs(cm) * 60.0);
  int t = 0;
  while (!abortNow() && t < timeoutMs) {
    if ((fabs(DL.position(degrees)) + fabs(DR.position(degrees))) / 2.0 >= targetDeg) break;
    p = fmin(p + STM_ACCEL_STEP, WALL_SPEED);
    wallSteer(-1.0, p);
    wait(LOOP_MS, msec); t += LOOP_MS;
  }
  if (abortNow() || t >= timeoutMs) { autoAborted = true; wallSoft = false; stopDrive(); return; }
  if (ARM_UP_FOR_SHOOT && !armIsUp) armUp();
  while ((shooterBusy || !shooterLoaded) && !abortNow()) { wallSteer(-1.0, WALL_SPEED); wait(LOOP_MS, msec); }
  if (autoAborted) return;
  shooterBusy = true;
  shooterRequest = true;                         // FIRE, the wheels keep reversing
  lastShotMs = (int)Brain.Timer.time(msec);
  intake.stop();
  while ((int)Brain.Timer.time(msec) - lastShotMs < STM_AFTER_FIRE_MS && !abortNow()) { wallSteer(-1.0, WALL_SPEED); wait(LOOP_MS, msec); }
  for (p = WALL_SPEED; p > 10.0 && !abortNow(); p -= 7.0) { wallSteer(-1.0, p); wait(LOOP_MS, msec); }   // soft stop
  stopDrive();
  wallSoft = false;
  pauseMs(STM_REST_MS);
  if (!autoAborted && intakeWanted) intakeOn();
  targetHeading = heading();
}

// Forward along the wall until the robot touches the end wall of the load zone. Calm speed and soft start, so it does not swing.
void stmFwd(double cm) {
  if (autoAborted) return;
  wallSoft = true;
  wallStart();
  const double goal  = cm * 10.0 * degPerMM();
  const double slow  = 10.0 * degPerMM();        // less than 10 mm in 150 ms = pushing against the end wall
  const int    limit = 4000;
  double p = 0.0, mark = 0.0;
  int t = 0, markT = 0;
  while (t < limit && !abortNow()) {
    const double pos = (DL.position(degrees) + DR.position(degrees)) / 2.0;
    if (pos >= goal) break;
    if (t - markT >= 150) {
      if (t > 600 && pos - mark < slow) break;   // arrived
      mark = pos; markT = t;
    }
    p = fmin(p + STM_ACCEL_STEP, STM_FWD_SPEED);
    wallSteer(1.0, p);
    wait(LOOP_MS, msec);
    t += LOOP_MS;
  }
  stopDrive();
  wallSoft = false;
  wait(DRIVE_REST_MS, msec);
  targetHeading = heading();
}

// Shot #1: extra reverse along the wall for BACK_EXTRA_1_MS, then shoot while still reversing.
void extraBackAndShoot() { continuousBackShoot(0, BACK_EXTRA_1_MS); }

// ============================================================
// L4 #2 AND #3
// ============================================================
// Position tracking for the L4 part (wheels + gyro), in mm. So the robot knows where the tower is after picking up L4 #3.
double odoX = 0.0, odoY = 0.0, towerX = 0.0, towerY = 0.0;
const double RAD = 0.01745329;
double odoLast = 0.0;                            // wheel travel (mm) already added since the wheel positions were set to 0
void odoTrack() {                                // add the wheel travel since the last call, in the direction the robot faces now
  const double mm_ = (DL.position(degrees) + DR.position(degrees)) / 2.0 / degPerMM();
  odoX += (mm_ - odoLast) * cos(heading() * RAD);
  odoY += (mm_ - odoLast) * sin(heading() * RAD);
  odoLast = mm_;
}
void odoCommit() {                               // same, then set both wheel positions to 0
  odoTrack();
  DL.setPosition(0.0, degrees);
  DR.setPosition(0.0, degrees);
  odoLast = 0.0;
}
double towerDist = TOWER_DIST_MM;
void rememberTower(double dist) {                        // call while standing at the post: the tower is straight ahead
  odoCommit();
  towerDist = dist;
  towerX = odoX + dist * cos(heading() * RAD);
  towerY = odoY + dist * sin(heading() * RAD);
}
double towerHeading() { return atan2(towerY - odoY, towerX - odoX) / RAD; }
double towerGap() {                              // mm still to drive to the post
  const double dx = towerX - odoX, dy = towerY - odoY;
  return sqrt(dx * dx + dy * dy) - towerDist;
}

// Lift the arm a little while driving to the post (saves time, the bag stays in the tray).
void armPreLift() {
  if (autoAborted || ARM_PRELIFT_DEG <= 0.0) return;
  arm.setStopping(hold);
  arm.setVelocity(100.0, percent);
  arm.spinToPosition(ARM_PRELIFT_DEG, degrees, false);
}

// Straight move in mm, held by the gyro at the heading it starts with.
// Also ends if the wheels are stuck, so the routine never hangs on the L4 post.
void l4Drive(double mm_, double speedPct = 100.0) {
  if (autoAborted) return;
  const double hold = (fabs(targetHeading - heading()) < 12.0) ? targetHeading : heading();   // also removes the small rest error of the turn
  const double dir  = signd(mm_);
  const double goal = fabs(mm_) * degPerMM();
  odoCommit();                                                           // also sets both wheel positions to 0
  const double k = speedPct / 100.0;                                     // slower = softer start and softer arrival too
  double p = 0.0, last = 0.0, lastPos = 0.0;
  int t = 0, still = 0;
  const int limit = 800 + (int)(fabs(mm_) * 8.0);                        // never push for long against the tower
  while (t < limit && !abortNow()) {
    const double pos  = dir * (DL.position(degrees) + DR.position(degrees)) / 2.0;
    const double rate = (pos - lastPos) * 1000.0 / LOOP_MS;
    lastPos = pos;
    const double left_ = goal - pos;
    if (left_ <= 2.0 + fmax(0.0, rate) * 0.02) break;                    // arrived
    p = fmin(p + 8.0 * k, fmax(DRIVE_MIN_SPEED, k * fmin(L4_DRIVE_SPEED, DRIVE_MIN_SPEED + 3.5 * sqrt(left_))));
    const double corr = clampd(L4_KP * (hold - heading()), 6.0 + 0.2 * p);
    setDrive(dir * p + corr, dir * p - corr);
    wait(LOOP_MS, msec);
    t += LOOP_MS;
    odoTrack();                                                          // also right when the tower turns the robot during the move
    if (fabs(pos - last) > 4.0) { last = pos; still = 0; }               // less than 4 deg in 150 ms = pushing
    else { still += LOOP_MS; }
    if (still >= L4_FAST_STALL_MS) break;                                     // pushed against something
  }
  stopDrive();
}
void l4Fwd(double mm_)  { l4Drive( fabs(mm_)); }
void l4FwdTower(double mm_) { l4Drive(fabs(mm_), L4_TOWER_SPEED); }      // forward to the tower, slower so the bag does not fall out
void l4Back(double mm_) { l4Drive(-fabs(mm_)); }

// Turn right by REAL degrees (gyro). Returns the heading before the turn, so the robot can turn back to exactly that.
double l4GyroRight(double deg) {
  const double before = heading();
  if (autoAborted) return before;
  odoCommit();
  targetHeading = before;
  turnRight(deg);
  odoCommit();
  return before;
}
// Turn back to a heading. If the tower blocks the turn: back up a little and turn again.
// Returns the extra mm it backed up, so the next forward move can add them.
double l4GyroBackTo(double before) {
  if (autoAborted) return 0.0;
  odoCommit();
  turnTo(before);
  odoCommit();
  if (autoAborted || fabs(before - heading()) < 6.0) return 0.0;
  l4Back(30);
  pauseMs(100);
  if (!autoAborted) turnTo(before);
  odoCommit();
  return 30.0;
}

void l4ArmUp() {                                 // lift the L4 and keep holding at L4_ARM_UP_POS
  if (autoAborted) return;
  arm.setStopping(hold);
  arm_moveTo(L4_ARM_UP_POS, 100.0, ARM_UP_TIMEOUT_MS);
  armIsUp = true;
}

// ---- dung_auto block moves (wheel encoders, same as the old code that worked after L4 #3) ----
drivetrain BlockDrive = drivetrain(DL, DR, 200, 173, 76, mm, 1.0);

void blockWait() {
  double lastL = DL.position(degrees), lastR = DR.position(degrees);
  int t = 0, still = 0;
  while (t < 4000 && !abortNow()) {
    wait(LOOP_MS, msec);
    t += LOOP_MS;
    if (t >= 50 && BlockDrive.isDone()) return;
    double l = DL.position(degrees), r = DR.position(degrees);
    if (fabs(l - lastL) > 1.0 || fabs(r - lastR) > 1.0) { lastL = l; lastR = r; still = 0; }
    else { still += LOOP_MS; }
    if (still >= L4_STALL_MS) break;
  }
  stopDrive();
}
void blockDrive(directionType dir, double mm_) {
  if (autoAborted) return;
  BlockDrive.setDriveVelocity(L4_DRIVE_SPEED, percent);
  BlockDrive.driveFor(dir, mm_, mm, false);
  blockWait();
}
void blockTurn(turnType dir, double deg) {       // deg = BLOCK degrees, the robot really turns about 2x
  if (autoAborted) return;
  BlockDrive.setTurnVelocity(BLOCK_TURN_SPEED, percent);
  BlockDrive.turnFor(dir, deg, degrees, false);
  blockWait();
}

// dir +1 = forward, -1 = backward. Ends after mm_ (if > 0), otherwise after ms.
void wallMove(double dir, double mm_, int ms) {
  if (autoAborted) return;
  const double goal = mm_ * degPerMM();
  wallStart();
  const int limit = (mm_ > 0.0) ? 1500 + (int)(mm_ * 6.0) : ms;
  double p = 0.0, last = 0.0;
  int t = 0, still = 0;
  while (t < limit && !abortNow()) {
    const double pos = dir * (DL.position(degrees) + DR.position(degrees)) / 2.0;
    if (mm_ > 0.0 && pos >= goal) break;
    p = fmin(p + WALL_ACCEL_STEP, WALL_SPEED);
    wallSteer(dir, p);
    wait(LOOP_MS, msec);
    t += LOOP_MS;
    if (fabs(pos - last) > 1.0) { last = pos; still = 0; }
    else { still += LOOP_MS; }
    if (mm_ > 0.0 && still >= L4_STALL_MS) break;                        // blocked
  }
  stopDrive();
  wait(DRIVE_REST_MS, msec);
  targetHeading = heading();
}
void wallFwd(double mm_)  { wallMove( 1.0, mm_, 0); }
void wallBack(double mm_) { wallMove(-1.0, mm_, 0); }
void wallFwdTime(int ms)  { wallMove( 1.0, 0.0, ms); }

// Turn right, but stop BEFORE parallel, so the nose still points a little toward the wall and away from the tower.
void turnRightToWall() {
  if (autoAborted) return;
  const double aim = wallHeading() - WALL_IN_DEG;
  turnTo(aim);
  if (!autoAborted && fabs(aim - heading()) > 6.0) turnTo(aim);          // turned too far or not enough: correct it once
}

// Drive forward onto the wall: the nose starts WALL_IN_DEG toward the wall and is almost parallel at the end.
void wallFwdIn(double mm_) {
  if (autoAborted) return;
  const double goal = mm_ * degPerMM();
  DL.setPosition(0.0, degrees);
  DR.setPosition(0.0, degrees);
  const int limit = 1500 + (int)(mm_ * 8.0);
  double p = 0.0, last = 0.0;
  int t = 0, still = 0;
  while (t < limit && !abortNow()) {
    const double pos = (DL.position(degrees) + DR.position(degrees)) / 2.0;
    if (pos >= goal) break;
    const double left = 1.0 - clampd(pos / goal, 1.0);                   // 1 at the start, 0 at the end
    const double lean = WALL_IN_END_DEG + (WALL_IN_DEG - WALL_IN_END_DEG) * left;
    p = fmin(p + DRIVE_ACCEL_STEP, WALL_IN_SPEED);
    const double corr = clampd(WALL_IN_KP * (wallHeading() - lean - heading()), WALL_IN_STEER);
    setDrive(p + corr, p - corr);
    wait(LOOP_MS, msec);
    t += LOOP_MS;
    if (fabs(pos - last) > 1.0) { last = pos; still = 0; }
    else { still += LOOP_MS; }
    if (still >= L4_STALL_MS) break;                                     // blocked
  }
  stopDrive();
  wait(DRIVE_REST_MS, msec);
  targetHeading = heading();
  wallGap = 15.0;                                                        // not sure yet that it touches the wall
}

void takeL4SecondThirdAndBag1() {
  // L4 #1 is already on the post and the arm is still up
  turnNudges = 0;
  rememberTower(L4_2_TOWER_DIST);
  stepPause("L4#1 arm DOWN", L4_PAUSE_MS); armDownStart();

  // ----- L4 #2 -----
  if (!autoAborted) intakeOn();
  stepPause("L4#2 back 30+", 0);         l4Back(30 + L4_2_EXTRA_BACK);  pauseMs(L4_PAUSE_MS);
  stepPause("L4#2 RIGHT gyro", 0);       const double postHeading2 = l4GyroRight(L4_2_TURN_DEG);
  armDownWait();
  stepPause("L4#2 fwd 120+ pick", 0);    l4Fwd(120 + L4_2_EXTRA_BACK);  pauseMs(L4_PICK_WAIT_MS);
  stepPause("L4#2 back 130+", 0);        l4Back(130 + L4_2_EXTRA_BACK + L4_2_CLEAR_BACK); pauseMs(L4_PAUSE_MS);
  odoCommit();
  const double aim2 = postHeading2 + clampd(towerHeading() - postHeading2, 20.0) + L4_2_AIM_OFF;   // never more than 20 degrees away from the L4 #1 direction
  stepPause("L4#2 LEFT aim tower", 0);   l4GyroBackTo(aim2);
  armPreLift();
  stepPause("L4#2 fwd to tower", 0);        l4FwdTower(fmin(160.0, fmax(60.0, towerGap() + L4_2_PUSH_MM)));
  intakeOff();                           pauseMs(L4_PAUSE_MS);
  rememberTower(TOWER_DIST_MM);
  stepPause("L4#2 arm UP", 0);           l4ArmUp();     pauseMs(L4_ARM_HOLD_MS);
  stepPause("L4#2 arm DOWN", 0);         armDownStart();

  // ----- L4 #3 -----
  if (!autoAborted) intakeOn();
  stepPause("L4#3 back 75", 0);          l4Back(L4_3_BACK_MM); pauseMs(L4_PAUSE_MS);
  stepPause("L4#3 RIGHT gyro", 0);       l4GyroRight(L4_3_TURN_DEG);
  armDownWait();
  stepPause("L4#3 fwd 80+ pick", 0);     l4Fwd(80 + L4_3_EXTRA_FWD_PICK);  pauseMs(L4_3_PICK_WAIT_MS);
  stepPause("L4#3 back 80+", 0);         l4Back(80 + L4_3_EXTRA_FWD_PICK + L4_3_CLEAR_BACK); pauseMs(L4_PAUSE_MS);
  odoCommit();
  stepPause("L4#3 LEFT aim tower", 0);   l4GyroBackTo(towerHeading() + L4_3_AIM_OFF);
  armPreLift();
  stepPause("L4#3 fwd to tower", 0);     l4FwdTower(fmin(160.0, fmax(40.0, towerGap() + L4_3_PUSH_MM)));
  intakeOff();                           pauseMs(L4_PAUSE_MS);
  stepPause("L4#3 arm UP (stays)", 0);   l4ArmUp();     pauseMs(L4_ARM_HOLD_MS);

  // ----- back away, then color bag #1 along the wall, the arm stays UP -----
  if (!autoAborted) intakeOn();
  stepPause("BAG1 back 80+", 0);         blockDrive(reverse, 80 + BAG1_EXTRA_BACK); pauseMs(100);
  stepPause("BAG1 LEFT 65", 0);          blockTurn(left, 65);      pauseMs(100);
  stepPause("BAG1 fwd 130", 0);          blockDrive(forward, 130); pauseMs(100);
  stepPause("BAG1 RIGHT to wall", 0);    turnRightToWall();
  stepPause("BAG1 fwd onto wall", 0);   wallFwdIn(BAG1_FWD_MM); pauseMs(100);
  turnNudges = TURN_NUDGES;
}

// Curved turn: fixed wheel speeds (e.g. left 80, right 100 = turns LEFT while moving forward) until the gyro has turned
// deltaDeg (- = left, + = right). Stops with a small lead for coasting.
void arcToHeading(double deltaDeg, double leftPct, double rightPct) {
  if (autoAborted) return;
  const double start = heading();
  const double goal  = start + deltaDeg;
  const double dir   = signd(deltaDeg);
  const int N = 5;
  double hist[N];
  for (int i = 0; i < N; i++) hist[i] = start;
  int idx = 0;
  double cl = 0.0, cr = 0.0;
  int t = 0;
  const int timeoutMs = 1500 + (int)(fabs(deltaDeg) * 40.0);
  while (t < timeoutMs && !abortNow()) {
    double h = heading();
    double rate = (h - hist[idx]) * 1000.0 / (LOOP_MS * N);        // deg/sec
    hist[idx] = h;
    idx = (idx + 1) % N;
    double toGo = (goal - h) * dir;                                // + = still to turn
    double lead = fmax(0.0, rate * dir) * ARC_TURN_LEAD_S;
    if (toGo <= lead + 1.0) break;
    cl += clampd(leftPct  - cl, DRIVE_ACCEL_STEP);
    cr += clampd(rightPct - cr, DRIVE_ACCEL_STEP);
    setDrive(cl, cr);
    wait(LOOP_MS, msec);
    t += LOOP_MS;
  }
  stopDrive();
  wait(DRIVE_REST_MS + 150, msec);
  Brain.Screen.setCursor(logRow, 1);
  Brain.Screen.print("ARC %4.0f got %.1f       ", deltaDeg, heading() - start);
  logRow++; if (logRow > 6) logRow = 2;
  targetHeading = heading();                                       // the arc changed the heading on purpose
}

// "Reset + calibrate the brain": stand still, (optionally recalibrate) the gyro, zero heading + wheel encoders.
void resetCalibrateGyro() {
  if (autoAborted) return;
  autoStatus("RESET GYRO");
  stopDrive();
  if (RECAL_FULL_GYRO) {                          // slow: ~2-3 s
    BrainInertial.calibrate();
    int guard = 0;
    while (BrainInertial.isCalibrating() && guard < 200 && !abortNow()) { wait(50, msec); guard++; }
  }
  headingBase += heading();                       // keep the start direction
  zeroHeading();                                  // fast: heading = 0 from here
  DL.setPosition(0.0, degrees);
  DR.setPosition(0.0, degrees);
}

// turn, then (optionally) re-zero the gyro so the NEXT turn starts from a fresh, drift-free reference
void turnLeftDeg(double d)  { if (autoAborted) return; turnLeft(d);  if (RECAL_AFTER_TURN) resetCalibrateGyro(); }
void turnRightDeg(double d) { if (autoAborted) return; turnRight(d); if (RECAL_AFTER_TURN) resetCalibrateGyro(); }

void abortEverything() {
  DL.stop(brake);
  DR.stop(brake);
  intake.stop();
  shoot.stop(hold);
  arm.stop(hold);
}

// ------------------------------------------------------------
// THE PLAN
// ------------------------------------------------------------
void autoRoutine() {
  autoRunning = true;
  autoAborted = false;
  autoStartMs = (int)Brain.Timer.time(msec);
  shooterRequest = false;
  shooterBusy = false;
  atBagMs = lastShotMs = autoStartMs - 10000;
  task shooterThread(shooterBackground);
  TouchLED10.setColor(red);
  Brain.Screen.clearScreen();
  logRow = 2;
  stepNo = 0;
  zeroHeading();
  headingBase = 0.0;                               // START direction = 0
  driveSpeedNow = DRIVE_MAX_SPEED;
  intakeOn();                                      // intake runs from the very start (startup + calibration already done)

  // Skyward's successful Route 1 pattern, with Skyward's movement numbers.
  // Actual Skyward file values take priority over old comments.

  // ===== PHASE 1: collect L4 =====
  stepPause("P1 fwd 10cm", 0); l4Fwd(92); pauseMs(L4_PAUSE_MS);   // Skyward original: 10cm
  turnNudges = 0;                                                 // no slow corrections in the L4 part
  stepPause("P1 LEFT 40", 0); if (!autoAborted) turnTo(-40);      // Skyward original: 40 degrees
  armPreLift();
  stepPause("P1 fwd to post", 0); l4FwdTower(L4_1_FWD_MM); pauseMs(L4_PAUSE_MS);
  stepPause("P1 arm UP", 0); armUp(L4_1_ARM_SPEED);

  // ===== L4 #2, L4 #3 and color bag #1 (dung_auto) =====
  takeL4SecondThirdAndBag1();

  // ===== Shot #1 with Skyward's extra reverse, then Skyward original to the end =====
  stepPause("P2 wait bag 1", BAG1_WAIT_MS);       // the bag goes into the shooter here, so the run below needs no stop
  shotSpeed = SHOT12_SPEED;
  stepPause("P2 back+fire1", 0);
  extraBackAndShoot();

  stepPause("P2 fwd to bag 2", 0); wallFwd(BAG2_FWD_CM * 10.0);     // color bag #2, straight along the wall
  stepPause("P2 wait bag 2", BAG2_WAIT_MS);
  // NEW: add a small forward runway before shot #2, then reverse continuously
  // through SHOT2_BACK_CM + longer extra reverse + shooter release.
  stepPause("P2 fwd 300 before #2", 0);
  wallFwdTime(SECOND_SHOT_FWD_MS);
  // Wait for the reload HERE, not at the yellow bar: the run below must not stop before the shot.
  const int run2Ms = STM_START_MS + (int)(SHOT2_BACK_CM * 1000.0 / STM_CM_PER_S) + BACK_EXTRA_2_MS;
  while (!shooterLoaded && (int)Brain.Timer.time(msec) + run2Ms < lastShotMs + RELEASE_MSEC + AFTER_SHOT_MSEC + RELOAD_MSEC + 100 && !abortNow()) wait(10, msec);
  stepPause("P2 back + fire2", 0);
  continuousBackShoot(SHOT2_BACK_CM, BACK_EXTRA_2_MS); // shot while still reversing
  shotSpeed = WALL_SPEED;

  // ===== PHASE 3: repeat =====
  int cycle = 0;
  while (!autoAborted) {
    if (AUTO_TIME_LIMIT_MS > 0 && (int)Brain.Timer.time(msec) - autoStartMs >= AUTO_TIME_LIMIT_MS) break;
    if (SPAM_MAX_CYCLES > 0 && cycle >= SPAM_MAX_CYCLES) break;
    cycle++;
    char lab[40];
    const int bag = cycle + 2;                     // the loop starts with red bag 3
    sprintf(lab, "P3 bag%d fwd", bag); stepPause(lab, 0);
    if (bag >= STM_FIRST_BAG) {                    // ----- shoot while moving -----
      stmFwd(bag == STM_FIRST_BAG ? STM_FWD_FIRST_CM : STM_BACK_CM + STM_FWD_MORE_CM);
      atBagMs = (int)Brain.Timer.time(msec);
      sprintf(lab, "P3 bag%d STM", bag); stepPause(lab, 0);
      stmBackShoot(STM_BACK_CM);
    } else {                                       // ----- old way -----
      wallFwd(SPAM_FWD_CM * 10.0);
      wallFwdTime(SPAM_FWD_EXTRA_MS);
      sprintf(lab, "P3 bag%d wait", bag); stepPause(lab, SPAM_DELAY_MS);
      sprintf(lab, "P3 bag%d back+shoot", bag); stepPause(lab, 0);
      continuousBackShoot(SPAM_BACK_CM, SPAM_BACK_EXTRA_MS);
    }
  }
  // >>> the routine STOPS here (LED: blinking PURPLE = auto finished) <<<


  if (autoAborted) abortEverything();
  autoRunning = false;
  Brain.Screen.setCursor(1, 1);
  Brain.Screen.print(autoAborted ? "AUTO ABORTED. Restart.     " : "AUTO DONE. Restart.        ");
  // finished: blink PURPLE forever (aborted: blink RED). Restart the program to run again.
  bool on = true;
  while (true) {
    TouchLED10.setColor(on ? (autoAborted ? red : purple) : black);
    on = !on;
    wait(300, msec);
  }
}

// ============================================================
// MAIN
// ============================================================
int main() {
  vexcodeInit();
  TouchLED10.setColor(purple);
  initDrive();
  batteryWarn(purple);        // low battery = red flashes + message, then start-up continues anyway
  startupUntilReady();        // PURPLE (shooter + arm) -> YELLOW blinking (reset + gyro) -> GREEN only if all OK

  // GREEN = ready. A player TOUCHES the Touch LED -> the autonomous routine starts. (no other start / test buttons)
  Brain.Screen.setCursor(7, 1); Brain.Screen.print("Touch the LED to START   ");
  int lastBatteryCheckMs = (int)Brain.Timer.time(msec);
  while (!TouchLED10.pressing()) {
    if ((int)Brain.Timer.time(msec) - lastBatteryCheckMs >= BATTERY_REPEAT_MS) {   // idle only: warn again, robot still fully usable
      lastBatteryCheckMs = (int)Brain.Timer.time(msec);
      batteryWarn(green);
    }
    wait(20, msec);
  }
  while (TouchLED10.pressing()) { wait(20, msec); }                  // starts when the hand lifts
  autoRoutine();                                                    // ends in an endless purple blink
  return 0;
}
