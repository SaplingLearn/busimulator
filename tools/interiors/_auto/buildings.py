"""Which building is drawn by which function."""
from . import b_arts, b_cars, b_offices, b_shops, b_teach

ALL = {**b_arts.ALL, **b_teach.ALL, **b_offices.ALL, **b_shops.ALL, **b_cars.ALL}
