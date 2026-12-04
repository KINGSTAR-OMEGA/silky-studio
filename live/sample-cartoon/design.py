"""Sound design of the live test sample. Run from anywhere:  python design.py   (writes video.json next to it)
Every sound has something to see at the same moment; the picture (video.tsx) reads these times from video.json."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from live_build import Video

HANDLE = "@your_kitchen"

v = Video("sample-cartoon", "Sample · live cartoon test (vertical)", duration=8.8)
v.scene(0.0, "Lane")
v.scene(3.0, "Phone")
v.scene(5.4, "End card")
v.caption(0.0, 3.0, "Live video test")
v.caption(3.0, 5.4, "Playing live")
v.caption(5.4, 8.8, "End card with typing")

v.sfx("title-pop", 0.10, "pop", 0)                       # title sticker
v.sfx("kid-bubble", 1.00, "arrive", 1, 1.0, 0.3)         # the child's speech bubble
v.sfx("uncle-heart", 1.75, "pop", -4, 1.14, -0.35)       # heart over the uncle
v.sfx("to-phone", 3.00, "whoosh", -6)                    # scene change
v.sfx("phone-bubble", 3.70, "arrive", 2, 1.06, -0.2)     # bubble beside the phone
v.sfx("phone-spark", 4.50, "ding", -3, 1.0, 0.2)         # the phone lights up
v.sfx("to-end", 5.40, "whoosh", -5, 1.05)                # scene change
v.sfx("card", 5.75, "pop", 1, 0.9)                       # end card drops in
for i in range(len(HANDLE)):                             # the handle types, one key per letter
    v.sfx("type-%02d" % i, 6.30 + i * 0.1, "key", -2 + 1.2 * ((i * 7) % 3 - 1) * 0.5, 0.96 + 0.04 * ((i * 5) % 3))
v.sfx("send", 7.90, "click", 0)                          # the button is pressed
v.sfx("sent", 8.08, "ding", -4, 1.15)                    # it turns green
v.save()
