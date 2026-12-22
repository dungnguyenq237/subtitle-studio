/** Original sample subtitles for the timing tools (written for this project; no film dialogue). */

export const SYNC_SAMPLE = {
  name: 'market-tour.srt',
  text: `1
00:00:03,200 --> 00:00:05,600
Good morning, and welcome to the market tour.

2
00:00:06,100 --> 00:00:08,900
The stalls open well before sunrise.

3
00:00:09,400 --> 00:00:12,000
<i>Chào buổi sáng! Hôm nay mình đi chợ nhé.</i>

4
00:00:12,800 --> 00:00:15,300
First stop: fresh herbs and lemongrass.

5
00:00:15,900 --> 00:00:18,400
Prices are written on small chalkboards.

6
00:00:19,000 --> 00:00:21,200
Ask before you take a photo.

7
00:00:22,000 --> 00:00:24,700
Next, the noodle stall on the corner.

8
00:00:25,300 --> 00:00:27,500
We'll meet back here at nine.
`
};

/** Cues drift progressively later (about +1 s at the start, +4 s near the end). */
export const DRIFT_SAMPLE = {
  name: 'pottery-class.srt',
  text: `1
00:00:05,000 --> 00:00:08,000
Welcome to the evening pottery class.

2
00:02:31,100 --> 00:02:34,600
Wedge the clay to push out the air bubbles.

3
00:07:12,400 --> 00:07:15,900
Keep your elbows braced against your knees.

4
00:12:40,800 --> 00:12:44,000
Open the centre slowly with your thumbs.

5
00:18:03,300 --> 00:18:06,800
<i>Từ từ thôi, đất còn ướt lắm.</i>

6
00:24:55,700 --> 00:24:59,000
Pull the walls up in three passes.

7
00:31:20,200 --> 00:31:23,600
Trim the base once it is leather-hard.

8
00:38:42,900 --> 00:38:46,100
Sign the bottom before it dries.

9
00:44:10,600 --> 00:44:14,000
Pieces go into the kiln on Thursday.

10
00:46:58,000 --> 00:47:02,000
Thanks for joining us tonight.
`
};

/** Timed for a 25 fps (PAL) release of a ~1:28 documentary. */
export const FRAME_RATE_SAMPLE = {
  name: 'river-documentary.vtt',
  text: `WEBVTT

00:00:12.100 --> 00:00:15.500
The river rises in the highlands, two thousand metres up.

00:14:30.250 --> 00:14:34.000
By spring, the meltwater has doubled its width.

00:31:05.000 --> 00:31:08.750
Fishermen here still use hand-woven nets.

00:47:22.500 --> 00:47:26.000
<i>Con sông này nuôi sống cả làng chúng tôi.</i>

01:02:40.000 --> 01:02:44.250
Downstream, the water slows and turns brown with silt.

01:27:55.000 --> 01:27:59.500
At last, it reaches the sea.
`
};

export const MERGE_SAMPLES = [
  {
    name: 'workshop-part1.srt',
    text: `1
00:00:01,000 --> 00:00:03,500
Welcome to part one of the bike repair workshop.

2
00:00:04,000 --> 00:00:07,000
Today we start with the brakes.

3
00:00:07,600 --> 00:00:10,400
Check that the pads touch the rim evenly.
`
  },
  {
    name: 'workshop-part2.srt',
    text: `1
00:00:00,800 --> 00:00:03,200
Part two: adjusting the gears.

2
00:00:03,800 --> 00:00:06,600
<i>Chỉnh từng nấc một, đừng vội.</i>

3
00:00:07,200 --> 00:00:09,900
Shift through every gear before you ride.
`
  }
];

export const SPLIT_SAMPLE = {
  name: 'city-walk.srt',
  text: `1
00:00:04,000 --> 00:00:07,500
We begin at the old railway station.

2
00:03:12,000 --> 00:03:15,200
The clock tower was rebuilt in 1962.

3
00:06:40,500 --> 00:06:44,000
Turn left at the flower market.

4
00:09:58,000 --> 00:10:02,000
This bakery opens at five every morning.

5
00:12:30,000 --> 00:12:33,400
<i>Bánh mì ở đây ngon nhất phố.</i>

6
00:15:05,200 --> 00:15:08,800
Cross the footbridge to the east bank.

7
00:18:44,000 --> 00:18:47,500
The murals here change every summer.

8
00:21:10,000 --> 00:21:13,600
Take the stairs down to the river path.

9
00:24:35,000 --> 00:24:38,200
Boats leave from this pier every half hour.

10
00:27:50,400 --> 00:27:54,000
The last stop is the night market.

11
00:29:20,000 --> 00:29:23,000
Thanks for walking with us.
`
};
