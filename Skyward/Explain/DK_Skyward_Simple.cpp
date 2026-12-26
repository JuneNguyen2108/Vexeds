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
 ==============================================================================
   TEAM SKYWARD  -  DRIVER CONTROL PROGRAM  (easy-to-read version)
 ==============================================================================

 WHAT THIS PROGRAM DOES
   A person drives the robot with the controller.
   The robot helps: it gets itself ready at the start, shoots and reloads by
   itself, and warns the team when the battery is getting low.

 THE PARTS OF THE ROBOT            PORT      NAME IN THE CODE
   Left wheel motor                 7        Left
   Right wheel motor               12        Right
   Two SlingShot (shooter) motors   8, 11    shoot  (both together)
   L4 arm motor                     6        arm
   Intake motor                     1        intake
   Touch LED (status light)        10        TouchLED10

 THE BUTTONS
   Left stick  (AxisA)   drive forward / backward
   Right stick (AxisC)   turn left / right
   L Up                  intake ON / OFF
   L Down (hold)         intake backwards (spit a bag out)
   R Up                  lift the arm
   R Down                lower the arm
   F Up                  shoot, then reload by itself
   F Down                shoot and do NOT reload (for repairs).
                         Press F Down again to get ready again.

 THE LIGHT
   Red / yellow flashing   getting ready, do not touch
   Green                   ready, arm is down
   Red                     arm is up
   Red / white flashing    change the battery

 HOW TO READ THIS FILE (top to bottom)
   PART 1  Settings        numbers we can change
   PART 2  Memory          things the robot remembers
   PART 3  Small helpers
   PART 4  Get ready       runs once when the program starts
   PART 5  Jobs            one function for each job
   PART 6  Arm buttons
   PART 7  Start of the program (main)

 WORDS USED IN C++
   const      a number that never changes while the program runs
   int        a whole number            double / float   a number with decimals
   bool       true or false
   void       a function that does a job and gives nothing back
   &&  = AND        ||  = OR        !  = NOT        ==  = "is equal to"
   wait(20, msec)   do nothing for 20 milliseconds (1000 msec = 1 second)
 ==============================================================================
*/


// ============================================================================
// PART 1 : SETTINGS  (change these numbers to tune the robot)
// ============================================================================

// ---- Motors and driving ----
const double MAX_SPEED  = 100.0;   // fastest motor speed, in percent
const double MAX_TORQUE = 100.0;   // strongest motor force, in percent
const double DEADBAND   = 15.0;    // ignore stick movements smaller than this
const double TURN_FACTOR = 0.8;    // how strong turning is (0.8 = 80%)

// A "trim" makes one wheel a little slower so the robot drives straighter.
const double LEFT_TRIM       = 1.0;   // left wheel going forward   (100%)
const double RIGHT_TRIM      = 0.8;   // right wheel going forward  ( 80%)
const double LEFT_BACK_TRIM  = 1.0;   // left wheel going backward  (100%)
const double RIGHT_BACK_TRIM = 0.8;   // right wheel going backward ( 80%)

// ---- Shooter (this robot has no sensor, so we use TIME) ----
const int RELOAD_MSEC     = 2500;  // pull back time after every shot
const int PULL_MSEC       = 5000;  // pull back time at start (longer, it may be fully loose)
const int RELEASE_MSEC    = 900;   // release time = the shot
const int AFTER_SHOT_MSEC = 100;   // short rest between the shot and the reload
const int SETTLE_MSEC     = 400;   // at start: rest after pulling back, before the arm moves

// ---- Arm (positions are in motor degrees) ----
const double ARM_UP_POS   = 460.0; // high position (460 lets the bag slide off the cage)
const double ARM_DOWN_POS = 0.0;   // low position
const double ARM_TOL_DEG  = 10.0;  // "close enough" to the target
const int    ARM_UP_TIMEOUT_MS   = 4000;  // give up waiting after this long
const int    ARM_DOWN_TIMEOUT_MS = 6000;
const int    ARM_INIT_MS         = 1000;  // at start: push the arm down for this long

// The robot may only shoot when the arm is high enough.
const double SHOOT_MIN_ARM_POS = 300.0;  // never shoot when the arm is below this
const double SHOOT_FRACTION    = 0.7;    // and it must be above 70% of the last real "up" height

// ---- Battery ----
const int BATTERY_WARN_PCT = 70;   // warn when the battery is at 70% or lower


// ============================================================================
// PART 2 : MEMORY  (what the robot remembers)
// ============================================================================

// ---- Sticks and intake ----
float A = 0.0;              // forward / backward stick value
float C = 0.0;              // turning stick value
bool  intakeIsOn = false;   // switched by L Up

// ---- Safety locks ----
bool controlsEnabled = false;  // false while getting ready: buttons do nothing
bool armBusy = false;          // true while the arm is moving
bool armUp = false;            // true when the arm is up
double armUpReached = 0.0;     // the height the arm really reached last time
bool shootCycle = false;       // true while shooting / reloading: arm buttons are locked
bool maintenance = false;      // true after F Down: shooter is left loose for repairs

// ---- Shooter steps ----
// The shooter goes through these steps in order. "enum" gives each step a name.
enum ShootPhase {
  SH_IDLE,      // doing nothing, waiting for a button
  SH_RELEASE,   // letting go = the shot
  SH_PAUSE,     // tiny rest
  SH_PULL       // pulling back = reload
};
ShootPhase shooterStep = SH_IDLE;
int shooterTicksLeft = 0;      // how many 20 msec loops are left in this step

// ---- Shooting permission (worked out again on every loop) ----
double armDegrees = 0.0;       // where the arm is now
double shootMinimum = 0.0;     // the arm must be at least this high
bool armHighEnough = false;
bool readyToShoot = false;

// ---- Buttons: remember last loop, so one press counts only once ----
bool fUpWasPressed = false;
bool fDownWasPressed = false;

// ---- Battery ----
bool batteryLow = false;       // once true it stays true until restart
bool batteryWatch = false;     // only check the battery after getting ready
int  batteryTimer = 0;         // counts loops, 50 loops = 1 second
int  batteryLowCount = 0;      // how many low readings in a row
int  batteryPercent = 100;

// ---- Lights and screen ----
int  lightTimer = 0;
bool lightIsRed = false;
int  screenTimer = 0;
bool startLightFlip = false;


// ============================================================================
// PART 3 : SMALL HELPERS
// ============================================================================

// Keep a number between -limit and +limit.
float keepInside(float value, float limit) {
  if (value > limit) {
    return limit;
  }
  if (value < -limit) {
    return -limit;
  }
  return value;
}

// Wait, and flash the light red / yellow while waiting.
void waitAndFlash(int ms) {
  int timePassed = 0;
  while (timePassed < ms) {
    if (startLightFlip) {
      TouchLED10.setColor(red);
    } else {
      TouchLED10.setColor(yellow);
    }
    startLightFlip = !startLightFlip;   // swap for next time

    wait(100, msec);
    timePassed = timePassed + 100;
  }
}

// Show green or red. The battery warning is more important, so it wins.
void setStateLight(color newColor) {
  if (batteryLow) {
    return;
  }
  TouchLED10.setColor(newColor);
}

// Move the arm to a position and wait until it arrives (or time runs out).
void moveArmTo(double position, int timeoutMs) {
  arm.setVelocity(MAX_SPEED, percent);
  arm.spinToPosition(position, degrees, false);   // false = do not block here

  int timePassed = 0;
  while (fabs(arm.position(degrees) - position) > ARM_TOL_DEG && timePassed < timeoutMs) {
    wait(10, msec);
    timePassed = timePassed + 10;
  }
}


// ============================================================================
// PART 4 : GET READY  (buttons are locked until this is finished)
// ============================================================================
void getReady() {
  controlsEnabled = false;
  batteryWatch = false;
  TouchLED10.setColor(red);

  // Step 1: stop every motor
  Left.stop();
  Right.stop();
  shoot.stop();
  intake.stop();
  arm.stop();

  // Step 2: give every motor the same settings
  // "brake" = stop firmly.  "coast" = let it roll to a stop.
  Left.setStopping(brake);
  Right.setStopping(brake);
  shoot.setStopping(brake);
  arm.setStopping(brake);
  intake.setStopping(coast);

  Left.setMaxTorque(MAX_TORQUE, percent);
  Right.setMaxTorque(MAX_TORQUE, percent);
  shoot.setMaxTorque(MAX_TORQUE, percent);
  intake.setMaxTorque(MAX_TORQUE, percent);
  arm.setMaxTorque(MAX_TORQUE, percent);

  Left.setVelocity(MAX_SPEED, percent);
  Right.setVelocity(MAX_SPEED, percent);
  shoot.setVelocity(MAX_SPEED, percent);
  intake.setVelocity(MAX_SPEED, percent);
  arm.setVelocity(MAX_SPEED, percent);

  // Step 3: pull the shooter back FIRST, then hold it there
  Brain.Screen.clearScreen();
  Brain.Screen.setCursor(1, 1);
  Brain.Screen.print("Pulling shooter back...");
  shoot.spin(forward);
  waitAndFlash(PULL_MSEC);
  shoot.stop(hold);              // "hold" = stay exactly here
  waitAndFlash(SETTLE_MSEC);
  Brain.Screen.setCursor(2, 1);
  Brain.Screen.print("Shooter loaded + holding");

  // Step 4: only now move the arm down, so it cannot knock the shooter
  arm.setPosition(0.0, degrees);
  arm.spin(reverse);
  waitAndFlash(ARM_INIT_MS);
  arm.stop(hold);
  waitAndFlash(300);

  // Check: did the arm really move?
  Brain.Screen.setCursor(3, 1);
  if (fabs(arm.position(degrees)) < 20.0) {
    Brain.Screen.print("WARNING: arm did not move!");
  } else {
    Brain.Screen.print("Arm homed (%.0f deg)", arm.position(degrees));
  }

  // Step 5: where the motors are now counts as zero
  arm.setPosition(0.0, degrees);
  Left.setPosition(0.0, degrees);
  Right.setPosition(0.0, degrees);
  shootMotorA.setPosition(0.0, degrees);
  shootMotorB.setPosition(0.0, degrees);
  intake.setPosition(0.0, degrees);

  // Step 6: clear the memory
  intakeIsOn = false;
  armBusy = false;
  armUp = false;
  armUpReached = 0.0;
  shootCycle = false;
  maintenance = false;
  shooterStep = SH_IDLE;
  waitAndFlash(200);

  // Step 7: green light, buttons work now
  TouchLED10.setColor(green);
  controlsEnabled = true;
  batteryWatch = true;
}


// ============================================================================
// PART 5 : JOBS  (the main loop calls these again and again)
// ============================================================================

// ---- JOB 1: DRIVING ----
void driveRobot() {
  A = Controller.AxisA.position();
  C = Controller.AxisC.position();

  // A stick that is almost in the middle counts as zero
  if (fabs(A) < DEADBAND) {
    A = 0.0;
  }
  if (fabs(C) < DEADBAND) {
    C = 0.0;
  }

  // Pick the trim for forward or for backward
  float leftTrim;
  float rightTrim;
  if (A >= 0) {
    leftTrim = LEFT_TRIM;
    rightTrim = RIGHT_TRIM;
  } else {
    leftTrim = LEFT_BACK_TRIM;
    rightTrim = RIGHT_BACK_TRIM;
  }

  // Turning: add to the left wheel, take away from the right wheel
  float leftSpeed  = A * leftTrim  + C * TURN_FACTOR;
  float rightSpeed = A * rightTrim - C * TURN_FACTOR;

  Left.setVelocity(keepInside(leftSpeed, MAX_SPEED), percent);
  Right.setVelocity(keepInside(rightSpeed, MAX_SPEED), percent);
  Left.spin(forward);
  Right.spin(forward);
}

// ---- JOB 2: INTAKE ----
// Holding L Down is most important. Next is the ON / OFF switch.
// Shooting never stops the intake.
void runIntake() {
  if (Controller.ButtonLDown.pressing() && controlsEnabled) {
    intake.spin(reverse);
  } else if (intakeIsOn) {
    intake.spin(forward);
  } else {
    intake.stop();
  }
}

// ---- JOB 3: MAY WE SHOOT NOW? ----
void checkIfReadyToShoot() {
  armDegrees = arm.position(degrees);

  // The arm must be above 70% of its real "up" height, and never below 300
  shootMinimum = armUpReached * SHOOT_FRACTION;
  if (shootMinimum < SHOOT_MIN_ARM_POS) {
    shootMinimum = SHOOT_MIN_ARM_POS;
  }

  armHighEnough = !armBusy && armDegrees >= shootMinimum;
  readyToShoot = controlsEnabled && shooterStep == SH_IDLE && armHighEnough && !maintenance;
}

// Start a shot. The other steps happen later in runShooterSteps().
void startShot() {
  shootCycle = true;                     // lock the arm buttons
  shoot.setVelocity(MAX_SPEED, percent);
  shoot.spin(reverse);                   // let go = SHOOT
  shooterStep = SH_RELEASE;
  shooterTicksLeft = RELEASE_MSEC / 20;  // one tick = one loop = 20 msec
}

// ---- JOB 4: F UP = shoot and reload ----
void checkShootButton() {
  bool fUp = Controller.ButtonFUp.pressing();

  // "pressed now AND not pressed last loop" = a brand new press
  if (fUp && !fUpWasPressed && readyToShoot) {
    startShot();
  }
  fUpWasPressed = fUp;
}

// ---- JOB 5: F DOWN = shoot without reload, or get ready again ----
void checkRepairButton() {
  bool fDown = Controller.ButtonFDown.pressing();

  if (fDown && !fDownWasPressed && controlsEnabled) {
    if (maintenance) {
      // second press: get ready again, like when we first started
      if (shooterStep == SH_IDLE && !armBusy) {
        getReady();
      }
    } else if (readyToShoot) {
      // first press: shoot and leave the shooter loose
      maintenance = true;
      startShot();
    }
  }
  fDownWasPressed = fDown;
}

// ---- JOB 6: MOVE THE SHOOTER TO ITS NEXT STEP WHEN TIME IS UP ----
// We count loops instead of waiting, so the team can KEEP DRIVING while it reloads.
void runShooterSteps() {
  if (shooterStep == SH_IDLE) {
    return;                              // nothing to do
  }

  shooterTicksLeft = shooterTicksLeft - 1;
  if (shooterTicksLeft > 0) {
    return;                              // this step is not finished yet
  }

  if (shooterStep == SH_RELEASE) {
    // the shot is done: relax the motors
    shoot.stop(coast);
    shooterStep = SH_PAUSE;
    shooterTicksLeft = AFTER_SHOT_MSEC / 20;

  } else if (shooterStep == SH_PAUSE) {
    if (maintenance) {
      // repair shot: do not reload
      shooterStep = SH_IDLE;
      shootCycle = false;
    } else {
      // normal shot: pull back again
      shoot.spin(forward);
      shooterStep = SH_PULL;
      shooterTicksLeft = RELOAD_MSEC / 20;
    }

  } else {
    // pulling back is finished: hold it, ready for the next shot
    shoot.stop(hold);
    shooterStep = SH_IDLE;
    shootCycle = false;                  // unlock the arm buttons
  }
}

// ---- JOB 7: BATTERY WARNING ----
void checkBattery() {
  // Read the battery once every second
  batteryTimer = batteryTimer + 1;
  if (batteryTimer >= 50) {
    batteryTimer = 0;
    batteryPercent = Brain.Battery.capacity();

    if (batteryWatch && !batteryLow) {
      if (batteryPercent <= BATTERY_WARN_PCT) {
        batteryLowCount = batteryLowCount + 1;
      } else {
        batteryLowCount = 0;
      }
      // 3 low readings in a row, so one short dip does not count
      if (batteryLowCount >= 3) {
        batteryLow = true;
      }
    }
  }

  // Flash red / white every 200 msec
  if (batteryLow && batteryWatch) {
    lightTimer = lightTimer + 1;
    if (lightTimer >= 10) {
      lightTimer = 0;
      lightIsRed = !lightIsRed;
      if (lightIsRed) {
        TouchLED10.setColor(red);
      } else {
        TouchLED10.setColor(white);
      }
    }
  }
}

// ---- JOB 8: WRITE ON THE BRAIN SCREEN (5 times a second) ----
void showStatus() {
  screenTimer = screenTimer + 1;
  if (screenTimer < 10) {
    return;
  }
  screenTimer = 0;

  // Line 1: arm height now / height needed to shoot
  Brain.Screen.setCursor(1, 1);
  if (armHighEnough) {
    Brain.Screen.print("Arm %4.0f/%.0f %s   ", armDegrees, shootMinimum, "OK");
  } else {
    Brain.Screen.print("Arm %4.0f/%.0f %s   ", armDegrees, shootMinimum, "LOW");
  }

  // Line 2: what the shooter is doing
  Brain.Screen.setCursor(2, 1);
  if (maintenance && shooterStep == SH_IDLE) {
    Brain.Screen.print("MAINT: FDown=revalidate  ");
  } else if (shooterStep == SH_IDLE && readyToShoot) {
    Brain.Screen.print("SHOOT %s   ", "READY");
  } else if (shooterStep == SH_IDLE) {
    Brain.Screen.print("SHOOT %s   ", "BLOCKED");
  } else if (shooterStep == SH_PULL) {
    Brain.Screen.print("SHOOT %s   ", "RELOADING");
  } else {
    Brain.Screen.print("SHOOT %s   ", "FIRING");
  }

  // Line 3: battery
  Brain.Screen.setCursor(3, 1);
  if (batteryLow) {
    Brain.Screen.print("Battery %d%% %s   ", batteryPercent, "CHANGE!");
  } else {
    Brain.Screen.print("Battery %d%% %s   ", batteryPercent, "");
  }
}

// THE MAIN LOOP: do every job, rest 20 msec, repeat forever.
void driverLoop() {
  while (true) {
    driveRobot();
    runIntake();
    checkIfReadyToShoot();
    checkShootButton();
    checkRepairButton();
    runShooterSteps();
    checkBattery();
    showStatus();
    wait(20, msec);
  }
}


// ============================================================================
// PART 6 : ARM AND INTAKE BUTTONS
// The Brain runs these by itself when a button is pressed.
// Driving keeps working while the arm moves.
// ============================================================================

// L Up: intake ON <-> OFF
void whenLUpPressed() {
  if (!controlsEnabled) {
    return;
  }
  intakeIsOn = !intakeIsOn;
}

// R Up: lift the arm
void whenRUpPressed() {
  // not allowed while: getting ready, shooting, arm moving, or already up
  if (!controlsEnabled || shootCycle || armBusy || armUp) {
    return;
  }

  armBusy = true;
  moveArmTo(ARM_UP_POS, ARM_UP_TIMEOUT_MS);
  arm.stop(hold);
  armUpReached = arm.position(degrees);   // remember the real height
  armUp = true;
  setStateLight(red);
  armBusy = false;
}

// R Down: lower the arm
void whenRDownPressed() {
  // only works when the arm is up
  if (!controlsEnabled || shootCycle || armBusy || !armUp) {
    return;
  }

  armBusy = true;
  moveArmTo(ARM_DOWN_POS, ARM_DOWN_TIMEOUT_MS);
  arm.stop(hold);
  arm.setVelocity(MAX_SPEED, percent);
  armUp = false;
  setStateLight(green);
  armBusy = false;
}


// ============================================================================
// PART 7 : THE PROGRAM STARTS HERE
// ============================================================================
int main() {
  // Initializing Robot Configuration. DO NOT REMOVE!
  vexcodeInit();

  getReady();   // the robot waits here until it is ready

  // Connect the buttons only AFTER the robot is ready
  Controller.ButtonLUp.pressed(whenLUpPressed);
  Controller.ButtonRUp.pressed(whenRUpPressed);
  Controller.ButtonRDown.pressed(whenRDownPressed);

  wait(15, msec);
  driverLoop();   // runs forever
}
