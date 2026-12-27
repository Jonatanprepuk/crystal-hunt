def make_move(game):
    gold = game.nearest_gold()
    if gold is not None and game.distance_to(gold) <= 4:
        return game.move_towards(gold)
    return game.move_towards(game.nearest_crystal())
