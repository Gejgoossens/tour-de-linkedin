"""Alle zinnen van het commentaar bij de eindshow. Sleutel -> (stem, kracht, tekst).
Stem: G = commentator, F = tweede commentator, S = Franse speaker. Kracht: 1 rustig, 2 opgewonden, 3 schreeuwen.
Namen staan zoals ze klinken. Nieuw opnemen: zie maak_commentaar.py."""
KLANK = {"Matta": "Matta", "Bouw": "Bough", "Corne": "Cornay", "Jari": "Yari", "Giyo": "Gheeyo", "Cas": "Cass"}
M, C = "Matta", "Corne"
Z = {}

def z(sleutel, stem, kracht, tekst):
    for n, k in KLANK.items():
        tekst = tekst.replace("{" + n + "}", k)
    assert sleutel not in Z and "{" not in tekst, sleutel
    Z[sleutel] = (stem, kracht, tekst)

GETAL = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
def getal(n):
    if n < 20: return GETAL[n]
    if n < 100: return "twenty thirty forty fifty sixty seventy eighty ninety".split()[n // 10 - 2] + ("-" + GETAL[n % 10] if n % 10 else "")
    return "a hundred" + (" and " + getal(n % 100) if n % 100 else "")
sec = lambda n: f"{getal(n)} second{'' if n == 1 else 's'}"

# opening
z("open1", "G", 1, "Good evening, and welcome, to Paris!")
z("open2", "G", 2, "One month of puzzles. One month of pain. And tonight, it all ends here!")
z("open3", "G", 3, "One! Yellow! Jersey!")
z("maand1", "G", 2, "What a month it has been! Thirty days of racing, and look how close they are!")
z("maand2", "F", 2, "I have not slept since Tuesday. Honestly. I have been looking at the standings all night.")
z("maand3", "G", 2, "They have ridden across an entire month, and you could still throw a blanket over the front two!")
# opkomst
z("op_Matta", "G", 2, "In the yellow jersey! Ten stage wins! One sling, one stone, and no fear at all! They call this rider David! {Matta}!")
z("op_Corne", "G", 2, "Feel the ground shake! The giant of this Tour! Goliath! {Corne}!")
z("op_Bouw", "G", 2, "Brilliant, or a disaster, and never anything in between! High Variance! {Bouw}!")
z("op_Jari", "G", 2, "The king of the mountains! The ruler of the Queens! {Jari}!")
z("op_Giyo", "G", 2, "Finally, a stage winner! The training monster! {Giyo}!")
z("op_Cas", "G", 2, "New to the bunch, and afraid of nobody! {Cas}!")
# affiche
z("vs1", "G", 3, "{Matta}! Against {Corne}!")
z("dg1", "G", 3, "David! Against Goliath!")
z("dg2", "G", 2, "David is looking for a stone!")
z("dg3", "G", 2, "The giant is moving! Goliath is moving!")
z("dg4", "F", 2, "I have read this story. But nobody told me the ending could change!")
z("dg5", "G", 2, "One final lap, for David, and for Goliath!")
z("dgwin_Matta", "G", 3, "The giant has fallen! David has beaten Goliath!")
z("dgwin_Corne", "G", 3, "Not this time, David! Goliath is still standing!")
z("vs2", "G", 2, "After thirty stages, after almost an hour of racing, there are two seconds between them. Two! Seconds!")
z("vs2x", "G", 2, "After thirty stages, there is almost nothing between them!")
z("vs3", "F", 2, "Two seconds! I take longer than that to find my glasses!")
# Parijs
z("parijs1", "S", 2, "Mesdames et messieurs! Bienvenue à Paris!")
z("parijs2", "G", 3, "And there it is! The Arc de Triomphe! The Champs-Élysées is in sight!")
z("parijs3", "G", 2, "Blue, white and red across the evening sky! Five laps to go. Five puzzles. One champion!")
z("parijs4", "S", 2, "Les coureurs arrivent sur les Champs-Élysées!")
# rondes
SPEL = {"Wend": "Wend", "Patches": "Patches", "Zip": "Zip", "Tango": "Tango", "Queens": "Queens"}
z("spel_Wend", "G", 2, "Wend! Where one wrong turn can cost you a whole Tour!")
z("spel_Patches", "G", 2, "Patches! Small squares, enormous consequences!")
z("spel_Zip", "G", 2, "Zip! Do not blink. Do not even breathe!")
z("spel_Tango", "G", 2, "Tango! It takes two. And oh, we have two!")
z("spel_Queens", "G", 2, "Queens! So many crowns, and somebody is going to lose their head!")
z("trui_nog", "F", 2, "And watch out! There is a jersey on the line here too!")
z("weg1", "G", 2, "And they are off!")
z("weg2", "G", 2, "Here we go! Over the cobbles they come!")
z("weg3", "G", 2, "And away! Listen to this crowd!")
# onderweg: aanvallen die je op het beeld ook ziet
for i, (stem, kr, zin) in enumerate((
    ("G", 2, "# attacks! # goes!"), ("G", 2, "Here comes #! What an answer!"), ("G", 2, "Now it's # in front!"), ("G", 3, "Oh, look at #! Look at # go!"),
    ("G", 2, "# is out of the saddle! Dancing on the pedals!"), ("G", 3, "Go on, #! Go on!"), ("F", 2, "# has found another gear! Where did that come from?"), ("G", 2, "And # hits the front again!"),
    ("G", 2, "A big, big turn from #!"), ("F", 2, "Watch #! Watch that acceleration!"), ("G", 2, "# is not waiting for anybody!"), ("G", 3, "Boom! There goes #!"),
    ("G", 2, "# on the outside! That is brave!"), ("F", 2, "What did # have for breakfast?"), ("G", 2, "And who is that on the front? It's #!"), ("G", 2, "# smells the finish!")), 1):
    for n in KLANK: z(f"aanval_{n}_{i}", stem, kr, zin.replace("#", "{" + n + "}"))
z("strijd6", "G", 2, "The noise is deafening! Paris is on its feet!")
z("strijd7", "F", 2, "My coffee has gone cold, and I do not care!")
z("strijd8", "G", 2, "Side by side on the cobbles! This is madness!")
z("strijd9", "G", 3, "What a race! What a race!")
z("strijd10", "F", 2, "They are playing chess at sixty kilometres an hour!")
z("strijd11", "G", 2, "Elbows out! Heads down! Nobody is blinking!")
z("strijd12", "G", 2, "You could not fit a sheet of paper between them!")
z("strijd1", "G", 2, "Wheel to wheel! Shoulder to shoulder! Neither one will give an inch!")
z("strijd2", "F", 2, "I cannot watch! Tell me when it's over!")
z("strijd3", "G", 2, "There is nothing in it! Absolutely nothing!")
z("strijd4", "F", 2, "This is not a puzzle any more. This is a knife fight!")
z("strijd5", "G", 2, "Back and forth! Back and forth! My heart cannot take this!")
z("sprint1", "G", 3, "Here comes the sprint!")
z("sprint2", "G", 3, "They're going for the line!")
z("sprint3", "G", 3, "It's a sprint! It's a sprint!")
z("alle1", "G", 3, "All six of them! All six are sprinting!")
z("alle2", "G", 3, "Here comes the sprint for the win! Who wants it?")
z("alle3", "G", 3, "Six riders! One line! Here we go!")
z("alle4", "G", 3, "They are all going for it! Look at this!")
z("nu1", "G", 2, "But look behind! The fight for the yellow jersey is still on!")
z("nu2", "G", 2, "And now, the sprint that really matters! {Matta} against {Corne}!")
z("nu3", "F", 2, "Forget the winner! Look at those two!")
z("nu4", "G", 2, "It is not over! {Matta} and {Corne} are still out there!")
z("foto1", "G", 3, "Photo finish! It's a photo finish!")
z("foto2", "F", 3, "Too close! I cannot call it!")
for n in KLANK:
    z(f"eerste_{n}", "G", 3, f"{{{n}}} takes it! {{{n}}} is first!")
    z(f"naam_{n}", "G", 3, f"{{{n}}}!")
for n in KLANK:
    z(f"over_{n}", "G", 3, f"{{{n}}} is over the line!")
# de strijd om plek vier
z("vier1", "G", 2, "And do not forget the other battle! Fourth place! {Jari}, {Cas} and {Giyo}, all of them still in it!")
z("vier5", "G", 3, "Five seconds! Five seconds, between fourth and fifth!")
z("vier2", "F", 2, "They say nobody remembers fourth place. Tell that to these three!")
for n in ("Jari", "Giyo", "Cas"):
    z(f"vier_{n}", "G", 3, f"{{{n}}} is up into fourth!")
    z(f"viernu_{n}", "G", 2, f"And in the battle for fourth, it is {{{n}}} in front!")
z("vierwin", "G", 2, "The first decision of the night! Fourth place, in the Tour de LinkedIn, goes to")
z("lijn1", "G", 2, "Look at those lines! They just will not let go of each other!")
z("lijn2", "F", 2, "That is not a graph. That is a heartbeat!")
z("maandlijn", "G", 2, "One month, in one picture! And look how close it still is!")
z("klok1", "G", 2, "The clock is ticking!")
z("klok2", "F", 3, "I can hear my own heart!")
for n in (M, C):
    for i in range(1, 16):
        z(f"pakt_{n}_{i}", "G", 2, f"{{{n}}} takes {sec(i)}!")
    z(f"pakt_{n}_veel", "G", 3, f"{{{n}}} takes an enormous chunk of time!")
    for i in range(1, 21):
        z(f"kop_{n}_{i}", "G", 2, f"{{{n}}} leads the Tour by {sec(i)}!" if i > 1 else f"{{{n}}} leads the Tour, by one single second!")
    z(f"kop_{n}_veel", "G", 2, f"{{{n}}} is riding away with this Tour!")
    z(f"kop_{n}_0", "G", 2, f"Level on time! But {{{n}}} is ahead on stage wins!")
    z(f"wissel_{n}_1", "G", 3, f"The yellow jersey changes hands! {{{n}}} takes the lead!")
    z(f"wissel_{n}_2", "G", 3, f"Unbelievable! {{{n}}} is in yellow!")
z("samen", "G", 3, "They cannot be separated! Exactly the same time!")
z("kop_gelijk", "G", 3, "Dead level! After a whole month, dead level!")
z("nakijk1", "F", 2, "You could not write this. Nobody would believe you!")
z("nakijk2", "F", 2, "Somebody get me a chair.")
z("nakijk3", "F", 2, "A month of work, and it comes down to this. Beautiful.")
# truien
TRUI = {"Wend": "blue", "Patches": "orange", "Zip": "green", "Tango": "white", "Queens": "polka dot"}
for g, k in TRUI.items():
    z(f"trui_{g}", "G", 2, f"The {k} jersey belongs to")
z("trui_houdt", "G", 2, "Held on! What a defence!")
z("trui_pakt", "G", 3, "Stolen! On the very last day!")
z("trui_deel", "G", 2, "Shared! We are going to need two jerseys!")
# laatste spel
z("slot1", "G", 1, "This is it. The last lap. The last puzzle of the year.")
z("slot2", "F", 1, "Thirty-one days. And it all comes down to this one.")
for n in (M, C, "Jari", "Cas", "Giyo"):
    for i in range(1, 16):
        z(f"moet_{n}_{i}", "G", 2, f"{{{n}}} has to win this one by {sec(i)}!")
    z(f"moet_{n}_veel", "G", 2, f"{{{n}}} needs a miracle now!")
z("rit1", "G", 2, "The last puzzle of the year! And first, the riders who are fighting for fourth!")
z("rit1b", "G", 1, "Two riders. One place. And only one of them can have it.")
z("rit2", "G", 1, "And now. Silence, please.")
z("vierrit", "G", 2, "And watch {Jari} and {Cas}! Fourth place is on a knife edge!")
for n in KLANK:
    z(f"beslist_{n}", "G", 3, f"That's it! It is over for {{{n}}}!")
    z(f"jacht_{n}", "G", 2, f"{{{n}}} must finish inside")
    z(f"optijd_{n}", "G", 3, f"Yes! {{{n}}} has done it! In time! In time!")
    z(f"telaat_{n}", "G", 3, f"Too late! It's too late for {{{n}}}!")
z("anders_geel", "G", 2, "If not, the Tour is lost!")
z("anders_vier", "G", 2, "If not, fourth place is gone!")
z("anders_leiding", "G", 2, "If not, the lead is gone!")
z("vod", "G", 3, "Under the red kite! One kilometre to go!")
z("om", "G", 3, "The time has gone!")
for i in range(1, 121):
    z(f"n{i}", "G", 2, sec(i) + "!")
for i in range(1, 6):
    z(f"af{i}", "G", 3, getal(i) + "!")
# winnaar
z("win0", "G", 1, "Ladies and gentlemen. The winner, of the Tour de LinkedIn, is")
z("win_Matta", "G", 3, "{Matta}! {Matta}! {Matta}!")
z("win_Corne", "G", 3, "{Corne}! {Corne}! {Corne}!")
for n in ("Bouw", "Jari", "Giyo", "Cas"):
    z(f"win_{n}", "G", 3, f"{{{n}}}! {{{n}}}! Nobody saw this coming! {{{n}}}!")
z("win2_Matta", "G", 2, "From the first of December to the very last night, chased, hunted, and never broken! {Matta} is the champion of the Tour de LinkedIn!")
z("win2_Corne", "G", 2, "Two seconds down with one day to go, and now, on top of the world! {Corne} is the champion of the Tour de LinkedIn!")
z("win2_x", "G", 2, "The champion of the Tour de LinkedIn! Remember where you were tonight!")
z("win3_1", "G", 3, "By one second! One! Single! Second!")
z("win3_0", "G", 3, "Level on time! It is decided on stage wins!")
z("win3_n", "G", 2, "Thirty-one stages, and it was decided on the last night of the year!")
z("win4", "F", 3, "I am crying! I am actually crying!")
for n, k in KLANK.items():
    z(f"vainqueur_{n}", "S", 2, f"Le vainqueur du Tour de LinkedIn! {{{n}}}!")
z("samenwin", "G", 3, "It's a tie! We have two champions!")
z("truien", "G", 2, "Now, the jerseys! Look at these colours!")
z("lantaarn", "F", 2, "And the red lantern. Every great Tour needs one!")
z("podium", "G", 2, "Your podium! What a sight! What a Tour!")
z("rook1", "F", 2, "More smoke? Are you sure?")
z("rook2", "F", 2, "I cannot see the podium any more!")
z("rook3", "F", 3, "Somebody call the fire brigade!")
z("eind", "G", 1, "That was December. Tomorrow, everybody starts again, at zero. Good night, from Paris.")

# ===== meer variatie =====
# Een sleutel met ~2, ~3, ... is een andere zin voor hetzelfde moment. Geluid.zeg wisselt ze vanzelf af, en pas als
# alle varianten van die soort (over alle renners heen) geweest zijn, begint het opnieuw.
def meer(sleutel, *zinnen, **vul):
    for i, x in enumerate(zinnen, 2):
        stem, kr, tekst = x if isinstance(x, tuple) else (*Z[sleutel][:2], x)
        for a, b in vul.items(): tekst = tekst.replace("%" + a, b)
        z(f"{sleutel}~{i}", stem, kr, tekst)
def nieuw(sleutel, *zinnen, **vul):
    stem, kr, tekst = zinnen[0]
    for a, b in vul.items(): tekst = tekst.replace("%" + a, b)
    z(sleutel, stem, kr, tekst); meer(sleutel, *zinnen[1:], **vul)

for n in KLANK:
    N = "{" + n + "}"
    meer(f"over_{n}", "%n is home!", "There's %n!", "In comes %n!", "And %n stops the clock!", "%n throws the bike at the line!", "Done! %n is done!", ("F", 2, "Safe and sound, %n!"),
        "%n empties the tank!", "That's %n, arms in the air!", "Welcome to Paris, %n!", ("F", 2, "%n! What an effort!"), "Here is %n, completely spent!", "%n crosses, and Paris roars!",
        ("G", 2, "The clock stops for %n!"), ("F", 2, "Respect, %n! Total respect!"), ("G", 2, "%n rolls in, and what a ride!"), ("F", 2, "Somebody get %n a glass of water!"), n=N)
    nieuw(f"tweede_{n}", ("G", 3, "%n is second!"), ("G", 3, "Second place, %n!"), ("G", 2, "And %n follows in second!"), ("G", 2, "%n grabs second!"), ("F", 2, "So close for %n! Second!"), n=N)
    nieuw(f"derde_{n}", ("G", 3, "%n takes third!"), ("G", 2, "Third place, for %n!"), ("G", 2, "And %n rounds out the podium!"), ("G", 2, "%n, in third!"), ("F", 2, "%n squeezes into the top three!"), n=N)
    nieuw(f"laatst_{n}", ("G", 2, "And finally, %n!"), ("G", 2, "And there is %n, the last one home!"), ("F", 2, "Better late than never, %n!"), ("G", 2, "And %n closes the door!"), ("F", 2, "%n took the scenic route!"), ("G", 2, "%n makes it! Everybody is in!"), n=N)
    meer(f"eerste_{n}", "Victory for %n!", "%n wins it! What a sprint!", "It's %n! It is %n!", "Nobody can touch %n!", "First across the line, %n!", "%n beats them all!", ("F", 3, "Oh my word, %n! What a finish!"), n=N)
    meer(f"beslist_{n}", "The door slams shut for %n!", "No way back now for %n!", n=N)
    meer(f"jacht_{n}", "%n has to be home within", "Listen carefully! %n has to finish inside", n=N)
    meer(f"optijd_{n}", "%n makes it! Just in time!", "Saved! %n is saved!", n=N)
    meer(f"telaat_{n}", "No! %n did not make it!", "The clock beats %n! Too late!", n=N)
for n in (M, C):
    N = "{" + n + "}"
    for i in range(1, 13): meer(f"kop_{n}_{i}", f"{N} in yellow, by {sec(i)}!", ("F", 2, f"The gap is {sec(i)}, and it belongs to {N}!"), f"{sec(i).capitalize()}! That is all {N} has!" if i < 7 else f"{sec(i).capitalize()} of daylight now for {N}!")
    for i in range(1, 11): meer(f"pakt_{n}_{i}", f"{N} grabs {sec(i)}!", f"That is worth {sec(i)} to {N}!")
    z(f"wissel_{n}_3", "G", 3, f"We have a new leader! It's {N}!"); z(f"wissel_{n}_4", "F", 3, f"I do not believe it! {N} takes over the yellow!"); z(f"wissel_{n}_5", "G", 3, f"Take off that jersey! It belongs to {N} now!")
for n in ("Jari", "Giyo", "Cas"):
    N = "{" + n + "}"
    meer(f"vier_{n}", "Fourth place changes hands! It's %n!", "%n jumps into fourth!", ("F", 3, "Look at that! %n is fourth!"), n=N)
    meer(f"viernu_{n}", "Fourth place still belongs to %n!", ("F", 2, "And %n is holding on to fourth! Just!"), "%n keeps the others behind! Still fourth!", ("F", 2, "Do not take your eyes off %n! Fourth, for now!"), n=N)
meer("samen", "Not a second between them! Not one!")
meer("trui_houdt", "Defended! That jersey is not going anywhere!", "Safe! What nerves!", ("F", 2, "Hands off! That one is taken!"))
meer("trui_pakt", "It changes shoulders! On the last day!", "What a robbery! What a ride!")
meer("trui_nog", ("G", 2, "And that is not all! There is a jersey to win!"), ("F", 2, "Keep one eye on the jersey as well!"), ("G", 2, "Two battles in one! There is a jersey at stake!"))
meer("anders_leiding", "If not, the lead changes hands!", ("F", 2, "Or it is goodbye to the lead!"))
def rij(naam, vanaf, *zinnen):
    for i, (stem, kr, tekst) in enumerate(zinnen, vanaf): z(f"{naam}{i}", stem, kr, tekst)
rij("weg", 4, ("G", 2, "The flag drops!"), ("G", 2, "Go! Go! Go!"), ("F", 2, "Hold on to your hats! Here they go!"), ("G", 2, "Another lap, another puzzle! They're away!"), ("G", 2, "Click, clack, into the pedals, and gone!"))
rij("sprint", 4, ("G", 3, "Now! Now! They launch it!"), ("G", 3, "Heads down! Full gas!"), ("F", 3, "This is it! This is it!"), ("G", 3, "Everything on the line, for the line!"), ("G", 3, "Two hundred metres!"))
rij("alle", 5, ("G", 3, "The whole bunch is flying!"), ("G", 3, "Look at the speed! Look at the speed!"), ("F", 3, "Nobody wants to brake!"), ("G", 3, "Who has the legs? Who has the legs?"), ("G", 3, "Here they come, down the Champs-Élysées!"))
rij("nu", 5, ("F", 2, "Now look at the clock! David and Goliath are still riding!"), ("G", 2, "Every second counts now, for {Matta}, and for {Corne}!"), ("G", 2, "The yellow jersey is still out on the road!"), ("F", 2, "And here comes the part I cannot watch!"))
rij("foto", 3, ("G", 3, "Who was that? Who was that?"), ("F", 3, "Get the magnifying glass!"), ("G", 3, "A tyre's width! No more than that!"))
rij("klok", 3, ("G", 2, "Tick! Tock! Tick! Tock!"), ("F", 2, "Nobody in Paris is breathing!"), ("G", 2, "The seconds are flying away!"))
z("lijn3", "G", 2, "Up, down, and up again! What a story those lines tell!"); z("lijn4", "F", 2, "I would frame that one, and hang it on the wall!")
rij("strijd", 13, ("G", 2, "The cobbles are shaking them to pieces!"), ("F", 2, "If you are at home, stand up! You should be standing!"), ("G", 2, "Past the lights, past the flags, faster and faster!"), ("G", 2, "And the Eiffel Tower is watching!"),
    ("F", 2, "My heart rate is higher than theirs!"), ("G", 2, "Look at those faces! That is pure pain!"), ("G", 2, "They switch! And they switch again!"), ("F", 2, "Do not blink! I mean it! Do not blink!"),
    ("G", 2, "You can hear the chains! You can hear the breathing!"), ("G", 2, "Fireworks in the sky, and fireworks on the road!"), ("F", 2, "Whoever designed this Tour deserves a medal!"), ("G", 2, "The crowd is ten deep, and every one of them is screaming!"),
    ("G", 2, "One wrong move here, and it is all over!"), ("F", 2, "This is why we love this sport!"), ("G", 2, "The bell is ringing, the legs are burning!"), ("G", 2, "Who is bluffing? Who still has something left?"))
rij("pauze", 1, ("G", 3, "Stop the clock! Stop the clock!"), ("F", 3, "Hold on! Stop everything!"), ("G", 3, "Freeze! Nobody move!"))
