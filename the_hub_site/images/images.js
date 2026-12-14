/* images.js - ONE place for every picture on the site.
   Each <img> in the HTML has data-img="name" (for example data-img="fries").
   To change a picture, change its link below. That is all. Use a full web address or a file in this folder, like "images/fries.jpg".
   If a link is missing or fails to load, the gray placeholder is shown instead.

   Credits: the food/dining ones are AI-generated Adobe Stock preview images (watermarked), events is an AI image from Pixabay.
   They are stand-ins for a class project. */
var IMAGES = {
  burger:         "https://as1.ftcdn.net/jpg/15/23/99/48/1000_F_1523994860_FjKsjptkzvvpwUsyUtB0mfOhVC7LbXri.jpg",   /* Hub Burger: home, menu, gallery */
  bowl:           "https://as2.ftcdn.net/jpg/12/69/25/87/1000_F_1269258711_iXtbLHjPmYb3bKgG8eTm6gY2yD0eP6DY.jpg",   /* Garden Bowl: home, menu, gallery */
  fries:          "https://as1.ftcdn.net/jpg/06/20/34/80/1000_F_620348012_LVH3hyjb2haOCDWmQSV7bNPFtOgcmKZ2.jpg",   /* Loaded Fries: home, menu */
  dining:         "https://as2.ftcdn.net/jpg/06/88/99/23/1000_F_688992389_mPLBl62IxbysSAPutbvgw2qhmcO5xbw5.jpg",   /* dining room: home hero, gallery */
  catering:       "https://as1.ftcdn.net/jpg/16/34/72/60/1000_F_1634726019_8RcDNhtPjmMrot264Ca8nAhr62q5OZy0.jpg",   /* food truck: services, gallery */
  private_dining: "https://as2.ftcdn.net/jpg/07/15/52/55/1000_F_715525546_b0kvp6PYZFuKdgl1apBcJlMSMZ5tElS6.jpg",   /* private dining: services, gallery (wide) */
  events:         "https://cdn.pixabay.com/photo/2024/03/29/13/56/ai-generated-8662940_1280.png",   /* events: services, gallery */
  map:            "images/placeholder.svg"   /* contact page map */
};
