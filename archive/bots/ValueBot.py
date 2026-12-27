def make_move(game):
    best_crystal = None
    best_score = 0
    for crystal in game.crystals:
        distance = game.distance_to(crystal)
        if distance > 0:
            score = crystal.value / distance
            if score > best_score:
                best_score = score
                best_crystal = crystal
    return game.move_towards(best_crystal)
