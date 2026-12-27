def make_move(game):
    if "right" in game.valid_moves:
        return "right"
    return "stay"
