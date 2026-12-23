partdown 2
assembly "Marionette balloon" {
  use basket = part("basket.part")
  use rim = part("rim.part")
  frame at_basket = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
  joint fix_basket = fixed(at_basket, basket.seat, same_way: true)
  frame at_rim = place(origin: [0, 0, 35], z: [0, 0, 1], x: [1, 0, 0])
  joint fix_rim = fixed(at_rim, rim.seat, same_way: true)
}
