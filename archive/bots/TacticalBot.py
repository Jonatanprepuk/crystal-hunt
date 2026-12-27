def make_move(game):
    def distance(a, b):
        return abs(a[0] - b[0]) + abs(a[1] - b[1])

    best, choice = 0, "stay"
    for crystal in game.crystals_within(game.max_turns - game.turn + 1):
        steps = game.distance_to(crystal)
        move = game.move_towards(crystal)
        rival = distance(game.opponent_position, crystal.position)
        chance = 1 if rival > steps else 0.38 if rival == steps else 0.25
        if distance(game.position_after_move(move), game.opponent_position) == 1:
            chance *= 0.06
        nearby = sum(c.value / (1 + distance(c.position, crystal.position)) ** 2
                     for c in game.crystals if c != crystal)
        score = chance * (crystal.value + 0.6 * nearby) / steps
        if score > best:
            best, choice = score, move
    return choice
