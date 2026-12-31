# Lift families: proposal for review

Every lift anyone has logged (235), sorted into 46 families.
If it all goes through, that's **178 variations** instead of 235 names: 57 fold into another entry.

- **Family**: the movement. Search and trends use it.
- **Variation**: keeps its own PRs and last time. Only where the numbers would not carry over (equipment, angle, one arm, another machine, a real grip change).
- **Folds into**: the same lift under another name, a cue, or a load mode. Its sets move across.
- **Load**: *weighted* = the weight was what you added; *assisted* = the weight was the help; *bodyweight* = your bodyweight was typed as the weight.
- **❓**: a question before anything moves (53 of them).

Data: `supabase/tools/families.json`. Nothing has changed in the database yet.

## Bench Press

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Bench Press | Barbell |  |  |  |
| Dumbbell Bench Press | Dumbbell |  |  |  |
| Incline Bench Press | Incline barbell |  |  |  |
| Incline Dumbbell Bench Press | Incline dumbbell |  |  |  |
| Wide Grip Bench Press | Wide grip barbell |  |  | ❓ Keep wide grip apart, or fold into Bench Press? Close grip would stay apart; wide is usually within a few pounds. |

## Squeeze Press

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Hex Press | Flat |  |  |  |
| Upper Chest Hex Press | Incline |  |  |  |
| Svend Press | Plate, standing |  |  |  |
| Inclined Svend Press | Plate, incline |  |  |  |
| Grip Press | ? |  |  | ❓ What is Grip Press? A squeeze press, or a grip trainer? |

## Push-up

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Push-ups | Floor |  | bodyweight |  |
| Incline Push-ups | Incline |  | bodyweight |  |
| Extreme Incline Pushups |  | → Incline Push-ups | bodyweight | ❓ Fold into Incline Push-ups, or keep the steep one apart? |
| Decline Pushup | Decline |  | bodyweight |  |
| Plyo Push-ups | Plyo |  | bodyweight |  |
| TRX Pushup | Suspension |  | bodyweight |  |

## Chest Fly

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Cable Fly | Cable, mid |  |  |  |
| Cable Cross |  | → Cable Fly |  |  |
| High to Low Cable Cross | Cable, high to low |  |  |  |
| Upper Cable Cross |  | → High to Low Cable Cross |  | ❓ Upper = from the top pulleys down? Then it's the same as High to Low. |
| Low Cable Cross | Cable, low to high |  |  |  |
| Elevated Cable Cross |  | → Low Cable Cross |  | ❓ Elevated = from the bottom pulleys up? Then it's the same as Low Cable Cross. |
| Single Arm Cable Fly | Cable, one arm |  |  |  |
| Single Arm Cable Cross |  | → Single Arm Cable Fly |  |  |
| Shoulder Cable Cross | ? |  |  | ❓ A chest fly at shoulder height, or a rear delt cross? (median 34 lb) |
| Dumbbell Fly | Dumbbell |  |  |  |
| Pec Fly | Machine |  |  |  |
| Pec pull | ? |  |  | ❓ What is Pec pull? (median 60 lb) |

## Dip

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Dips | Bars |  |  |  |
| Weighted Dips |  | → Dips | weighted | ❓ Were these weights the plate you added, or your body plus the plate? Median 200 suggests body plus plate. |
| Assisted Dips |  | → Dips | assisted |  |
| Seated Dip | Machine, seated |  |  |  |
| Dip Machine |  | → Seated Dip |  | ❓ Same machine as Seated Dip? Medians are 145 vs 195. |
| Assisted |  | → Dips | assisted | ❓ One set called just 'Assisted' at 150: dips or pull-ups? |

## Shoulder Press

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Overhead Press | Barbell, standing |  |  |  |
| Shoulder Press | ? |  |  | ❓ Three of you use plain 'Shoulder Press' (median 70). Barbell, dumbbell or machine? It may need splitting per person. |
| Front Shoulder Press |  | → Overhead Press |  | ❓ Barbell in front of the head = Overhead Press? |
| Dumbbell Shoulder Press | Dumbbell |  |  |  |
| Dumbbell Overhead Press |  | → Dumbbell Shoulder Press |  |  |
| Wide Dumbbell Shoulder Press |  | → Dumbbell Shoulder Press |  |  |
| Seated Dumbbell Shoulder Press |  | → Dumbbell Shoulder Press |  | ❓ Seated vs standing dumbbell press: fold together (numbers are close), or keep seated apart? |
| Seated Shoulder Press | ? |  |  | ❓ Seated with what? Median 80, like the dumbbell press. |
| Machine Shoulder Press | Machine |  |  |  |
| Arnold Press | Arnold (dumbbell) |  |  |  |
| Single Arm Dumbbell Shoulder Press | Dumbbell, one arm |  |  |  |
| Single Arm Dumbbell Overhead Press |  | → Single Arm Dumbbell Shoulder Press |  |  |
| Single Arm Shoulder Press |  | → Single Arm Dumbbell Shoulder Press |  |  |
| Shoulder | ? |  |  | ❓ Three sets called just 'Shoulder' at 80. Which lift? |

## Landmine Press

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Landmine Press | Standard |  |  |  |

## Lateral Raise

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Lateral Raise | Dumbbell |  |  |  |
| Seated Lateral Raise |  | → Lateral Raise |  |  |
| Rainbow Lateral Raise |  | → Lateral Raise |  | ❓ A path cue on the same dumbbell raise, or different enough to keep? |
| The Smallest Lateral Raise |  | → Lateral Raise |  | ❓ One set at 4 lb: a joke entry? Fold in, or delete. |
| Cable Lateral Raise | Cable |  |  |  |
| Seated Lateral Raise Machine | Machine |  |  |  |
| Butterfly Raise | ? |  |  | ❓ What is Butterfly Raise? (median 43, 24 sets) |
| Seated Shoulder Raise | ? |  |  | ❓ Which raise is Seated Shoulder Raise? (median 80) |

## Y Raise

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Dumbbell UCV Raise | Dumbbell |  |  |  |
| Dumbbell UCV Low Raise | Dumbbell, low |  |  | ❓ Median 100 on a low Y raise looks like a total of both hands. Per hand? |
| Dumbbell L Raise | L raise |  |  |  |
| Ws | W raise |  |  |  |

## Front Raise

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Front Raise | Dumbbell |  |  |  |
| Cable Shoulder Front Raise | Cable |  |  |  |
| Overhead Plate Raise | Plate, to overhead |  |  |  |

## Rear Delt Fly

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Rear Delt Fly | Dumbbell |  |  |  |
| Reverse Fly |  | → Rear Delt Fly |  | ❓ Reverse Fly median 65 vs Rear Delt Fly 50: dumbbells, or the machine? |
| Rear Delt Raise |  | → Rear Delt Fly |  | ❓ Rear Delt Raise median 80: dumbbells, or a machine? |
| Rear Delta Fly Machine | Machine |  |  |  |
| Cable Rear Delt Fly | Cable |  |  |  |
| Cable Rear Delt Raise |  | → Cable Rear Delt Fly |  |  |
| Cable Shoulder Fly |  | → Cable Rear Delt Fly |  |  |
| Bend Over Cable Shoulder Fly |  | → Cable Rear Delt Fly |  |  |

## Face Pull

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Face Pull | Cable |  |  |  |
| Face Pull into Overhead Hold | Into overhead hold |  |  |  |

## Pull-up

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Pull-ups | Overhand |  | bodyweight |  |
| Assisted Pullups |  | → Pull-ups | assisted |  |
| Chin-ups | Underhand |  | bodyweight |  |
| Hammer Grip Pullup | Neutral grip |  | bodyweight |  |
| Scapula Pull-up | Scapular |  |  |  |

## Lat Pulldown

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Lat Pulldown | Overhand |  |  |  |
| Overhand Lat Pulldown |  | → Lat Pulldown |  |  |
| Front Pulldown |  | → Lat Pulldown |  |  |
| Lat The |  | → Lat Pulldown |  | ❓ Three sets called 'Lat The' at 115: a half-typed Lat Pulldown? |
| Wide Grip Lat Pulldown | Wide grip |  |  |  |
| Close Grip Lat Pulldown | Close grip |  |  |  |
| Underhand Lat Pulldown | Underhand |  |  |  |
| Single Arm Cable Lat Pulldown | One arm |  |  |  |
| Single Arm Pulldown |  | → Single Arm Cable Lat Pulldown |  |  |

## Straight-Arm Pulldown

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Straight-Arm Pulldown | Cable |  |  |  |
| Single Arm Cable Pull | One arm |  |  | ❓ A one-arm straight-arm pulldown? (median 20) |

## Row

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Seated Cable Row | Cable, seated |  |  |  |
| Standing Cable Row | Cable, standing |  |  |  |
| Single Arm Cable Row | Cable, one arm |  |  |  |
| Machine Row | Machine |  |  |  |
| Sitting Mid Row |  | → Machine Row |  | ❓ Same machine as Machine Row? (median 100 vs 180) |
| Wide Grip Row | Wide grip |  |  |  |
| Wide grip mid row |  | → Wide Grip Row |  |  |
| Seated Wide Row |  | → Wide Grip Row |  |  |
| High Row | High row |  |  |  |
| Seated High Row |  | → High Row |  |  |
| Dumbbell High Row | Dumbbell high row |  |  |  |
| Single-Arm Dumbbell Row | Dumbbell, one arm |  |  |  |
| Three-Point Row |  | → Single-Arm Dumbbell Row |  | ❓ Three-point = one hand on the bench? Then it's the same lift. |
| Chest Supported Row | Chest supported |  |  |  |
| Laying Row |  | → Chest Supported Row |  |  |
| Chest Supported Wide Row | Chest supported, wide |  |  |  |
| Landmine Row | Landmine |  |  |  |
| Inverted Row | Bodyweight |  | bodyweight |  |
| Row | ? |  |  | ❓ Plain 'Row' (median 120): which row? |
| Rows | ? |  |  | ❓ Plain 'Rows' (median 50): which row? |

## Shrug

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Dumbbell Shrug | Dumbbell |  |  |  |
| Shrugs |  | → Dumbbell Shrug |  | ❓ Plain Shrugs median 160, same as Dumbbell Shrug. Dumbbells? |
| Kettlebell Shrug |  | → Dumbbell Shrug |  |  |
| Hex Bar Shrug | Trap bar |  |  |  |
| Cable Shrug | Cable |  |  |  |
| Incline Shrug | Incline (chest down) |  |  |  |
| Supported Shrug |  | → Incline Shrug |  | ❓ Supported = chest on an incline bench? |
| Scapular Raise | ? |  |  | ❓ Scapular Raise at 162: a shrug? |

## Curl

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Dumbbell Curl | Dumbbell |  |  |  |
| Bicep Curl |  | → Dumbbell Curl |  | ❓ Your own Bicep Curl sets were already folded in. These 34 are a friend's: dumbbells too? |
| One and a half rep Bicep Curl |  | → Dumbbell Curl |  |  |
| Seated Curl |  | → Dumbbell Curl |  |  |
| One Cosmic Crisp Curl |  | → Dumbbell Curl |  | ❓ One set at 1 lb (an apple?). Delete instead? |
| Incline Dumbbell Curl | Incline dumbbell |  |  |  |
| Concentration Curl | Concentration |  |  |  |
| Crossbody Curl | Crossbody |  |  |  |
| Goblet Curl | Goblet |  |  |  |
| Preacher Curl | Preacher |  |  |  |
| Barbell Curl | Barbell |  |  |  |
| EZ-Bar Curl | EZ bar |  |  |  |
| Drag Curl | Drag |  |  |  |
| Incline Drag Curl | Incline drag |  |  |  |
| Cable Curl | Cable |  |  |  |
| Cable High Curl | Cable, high |  |  |  |
| Bayesian Cable Curl | Cable, Bayesian |  |  |  |
| No Money Curls | No money |  |  |  |
| Hammer Curl | Hammer |  |  |  |
| Crossbody Hammer Curl |  | → Hammer Curl |  | ❓ Crossbody hammer = the same as a hammer curl across the body? Or keep apart? |
| Preacher Hammer Curl | Hammer, preacher |  |  |  |
| Cable Hammer Curl | Hammer, cable (rope) |  |  |  |

## Wrist Curl

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Wrist Curl | ? |  |  | ❓ Plain Wrist Curl (median 60): barbell or dumbbell? |
| Barbell Wrist Curl | Barbell |  |  |  |
| Dumbbell Wrist Curl | Dumbbell |  |  |  |
| Kettlebell Wrist Curls | Kettlebell |  |  |  |

## Wrist Extension

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Kettlebell Wrist Extension | Kettlebell |  |  |  |
| Hanging Wrist Extensions | Hanging |  |  |  |

## Grip

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Kettlebell Thumb Squeeze | Thumb squeeze |  |  |  |
| Hulk Hands | Hulk hands |  |  |  |

## Triceps Pushdown

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Tricep Pushdown | Cable |  |  |  |
| Cable Tricep Extension |  | → Tricep Pushdown |  | ❓ Cable Tricep Extension (median 110): a pushdown, or overhead? |
| Single Arm Cable Pushdown | Cable, one arm |  |  |  |
| Tricep Pushdown Machine | Machine |  |  |  |

## Overhead Triceps Extension

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Overhead Tricep Extension | Dumbbell |  |  |  |
| Dumbbell Tricep Overhead Extension |  | → Overhead Tricep Extension |  |  |
| Cable Overhead Tricep Extension | Cable |  |  |  |
| Behind the back Tricep Extension | Behind the back |  |  |  |
| Reverse Grip Tricep Extension Behind |  | → Behind the back Tricep Extension |  | ❓ Same as behind the back, with the grip flipped? |
| Reverse Grip Tricep Dorsal Extension |  | → Behind the back Tricep Extension |  | ❓ Same as behind the back? (median 60, same as the others) |

## Skull Crusher

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Skull Crusher | ? |  |  | ❓ Plain Skull Crusher (median 40): EZ bar or dumbbell? |
| Barbell Skull Crushers | Barbell |  |  |  |
| Dumbbell Skull Crusher | Dumbbell |  |  |  |
| Headbangers | ? |  |  | ❓ What are Headbangers? (median 40) |

## Triceps Kickback

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Dumbbell Kickback | Dumbbell |  |  |  |

## Squat

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Barbell Squat | Barbell, back |  |  |  |
| Front Squat | Barbell, front |  |  |  |
| Goblet Squat | Goblet |  |  |  |
| Heel-Elevated Goblet Squat | Goblet, heels up |  |  |  |
| Dumbbell Shoulder Squat | Dumbbells on shoulders |  |  |  |
| Trap Bar Squat | Trap bar |  |  |  |
| Hex Bar Heel Elevated Squat |  | → Trap Bar Squat |  | ❓ Heels up on the trap bar: fold in (like goblet), or keep apart? |
| Hack Squat | Hack machine |  |  |  |
| Atg Hack Squat |  | → Hack Squat |  |  |
| Bodyweight Squat | Bodyweight |  |  |  |
| Deep Squats Walk | ? |  |  | ❓ One set of Deep Squats Walk at 120: a duck walk with weight? |

## Split Squat

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Bulgarian Split Squat | Bulgarian (back foot up) |  |  |  |
| Split Squat | Floor |  |  |  |
| Ipsilateral Split Squat | Ipsilateral |  |  |  |

## Lunge

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Barbell Lunge | Barbell |  |  |  |
| Weighted Lunge | Dumbbell |  |  | ❓ One set of Weighted Lunge at 80: dumbbells? |

## Step-Up

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Step-Up | Box |  |  |  |
| 20 inch box Single leg step ups |  | → Step-Up |  |  |

## Leg Press

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Leg Press | Sled |  |  |  |
| Seated leg press | Seated machine |  |  |  |

## Deadlift

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Deadlift | Barbell |  |  |  |
| Trap Bar Deadlift | Trap bar |  |  |  |
| Heel Elevated Trap Bar Deadlift | Trap bar, heels up |  |  |  |
| Raised Elevated Heel Hex Deadlift |  | → Heel Elevated Trap Bar Deadlift |  |  |

## Romanian Deadlift

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| RDL | Barbell |  |  |  |
| Kettlebell RDL | Kettlebell |  |  |  |

## Hip Thrust

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Barbell Hip Thrust | Barbell, bench |  |  |  |
| Glute Bridge | Floor bridge |  |  |  |
| Weighted Glute Bridge |  | → Glute Bridge | weighted |  |

## Leg Curl

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Lying Leg Curl | Lying |  |  |  |
| Seated Leg Curl | Seated |  |  |  |
| Standing Leg Curl | Standing (one leg) |  |  |  |
| Leg Curl Machine | ? |  |  | ❓ Leg Curl Machine (median 80): lying or seated? |
| Leg Curls |  | → Leg Curl Machine |  |  |

## Leg Extension

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Leg Extension | Machine |  |  |  |

## Calf Raise

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Leg Press Calf Raise | On the leg press |  |  |  |
| Calf Raise |  | → Leg Press Calf Raise |  | ❓ Plain Calf Raise median 586 matches the leg press. All on the leg press, or two machines (some sets are 160 to 225)? |
| Calf Raise Machine | Standing machine |  |  | ❓ Median 496: standing calf machine? |
| Standing Calf Raise | Standing, free weight |  |  |  |
| Toes Pointed In Calf Raise |  | → Standing Calf Raise |  |  |
| Toes Pointed Out Calf Raise |  | → Standing Calf Raise |  |  |
| Dumbbell Calf Raise |  | → Standing Calf Raise |  |  |
| Incline Calf Raise | Incline |  |  |  |
| Seated Calf Raise | Seated |  |  |  |

## Tibialis Raise

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Weighted Tibialis Raises | Weighted |  |  |  |

## Hip Abduction

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Hip Abduction Machine | Machine |  |  |  |
| Standing Cable Hip Abduction | Cable |  |  |  |
| Laying leg side raise | Lying |  |  |  |
| Banded Side Step | Banded walk |  |  |  |
| Hip Huggers | ? |  |  | ❓ What are Hip Huggers? (median 85) |

## Hip Adduction

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Hip Adduction Machine | Machine |  |  | ❓ Medians split 36 to 50 and 175 to 200: two machines? Which is whose? |
| Laying Hip Adduction | Lying |  |  |  |

## Hip Hinge

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Back Extension | Bench |  |  |  |
| Cable Pull Through | Cable pull-through |  |  |  |
| Kettlebell Swing | Kettlebell swing |  |  |  |

## Core Rotation

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Woodchopper | Cable woodchop |  |  |  |
| Cable Trunk Rotation | Cable rotation |  |  |  |
| Plate Halos | Plate halo |  |  |  |
| Around The Worlds | Around the world |  |  |  |

## Core

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Weighted Leg Raise | Leg raise |  |  |  |
| Sit Ups | Sit-up |  |  |  |
| Dumbbell Side Bend | Side bend |  |  |  |
| Overhead Plate March | Plate march |  |  |  |

## Rotator Cuff

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Cable External Rotation | External, cable |  |  |  |
| Cable Internal Rotations | Internal, cable |  |  |  |
| Rotator Cuff raise |  | → Cable External Rotation |  | ❓ One set at 3 lb: dumbbell external rotation? |

## Hang

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Dead Hang | Two hands |  |  |  |

## Upright Pull

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Dumbbell High Pull | Dumbbell |  |  |  |

## Unsorted

| Lift | Variation | Folds into | Load | Question |
|---|---|---|---|---|
| Cable Bow Draw | ? |  |  | ❓ Cable Bow Draw (120): a one-arm row? |
| Saber Pulls | ? |  |  | ❓ What are Saber Pulls? (12 sets, median 40) |
| Lip Busters | ? |  |  | ❓ What are Lip Busters? (6 sets, median 42) |
| Bands | ? |  |  | ❓ Three sets called 'Bands' at 80: which lift? |
