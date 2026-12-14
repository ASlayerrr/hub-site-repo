/* The Hub - site.js
   Plain JavaScript (no libraries) that makes the forms, cart, burger builder and order confirmation work.
   The cart and the finished order are kept in sessionStorage (the browser's memory for this tab).
   Card details are NEVER saved. */

var TAX_RATE = 0.0925;
var WAIT_MINUTES = 5;                         /* how long a delivery driver waits before leaving the food nearby */
var HUB_ADDRESS = "333 Murfreesboro Pike, Nashville, TN 37210";

/* sessionStorage wrapper: if the browser blocks storage, fall back to plain memory so nothing crashes */
var memory = {};
var store = {
  get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return memory[k] || null; } },
  set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) { memory[k] = v; } },
  remove: function (k) { try { sessionStorage.removeItem(k); } catch (e) { delete memory[k]; } }
};

/* ---------- small helpers ---------- */
function $(id) { return document.getElementById(id); }
function money(n) { return "$" + (Math.round(n * 100) / 100).toFixed(2); }
function plural(n) { return n + (n === 1 ? " item" : " items"); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function getCart() {
  var saved = store.get("hubCart");
  return saved ? JSON.parse(saved) : [];
}
function saveCart(cart) { store.set("hubCart", JSON.stringify(cart)); }

function cartTotals(cart) {
  var subtotal = 0;
  var count = 0;
  cart.forEach(function (line) {
    subtotal += line.price * line.qty;
    count += line.qty;
  });
  var tax = Math.round(subtotal * TAX_RATE * 100) / 100;
  return { subtotal: subtotal, tax: tax, total: subtotal + tax, count: count };
}

/* make an element; textContent means typed text is never run as HTML */
function make(tag, text, className) {
  var e = document.createElement(tag);
  if (text) { e.textContent = text; }
  if (className) { e.className = className; }
  return e;
}

/* the option list of a cart line (carts saved by an older version of the site used size + prefs) */
function lineDetails(line) {
  if (line.details) { return line.details; }
  var old = [];
  if (line.size) { old.push(line.size); }
  return old.concat(line.prefs || []);
}

/* "$13.50 each · Double stack · Beef · Note: extra napkins" */
function describeLine(line) {
  var parts = lineDetails(line).slice();
  if (line.note) { parts.push("Note: " + line.note); }
  return money(line.price) + " each" + (parts.length ? " · " + parts.join(" · ") : "");
}

/* draw the list of order lines (used by the menu cart, checkout and confirmation) */
function renderLines(box, cart, withActions) {
  box.textContent = "";
  cart.forEach(function (line, i) {
    var wrap = make("div", "", "stack");
    var top = make("div", "", "line");
    top.appendChild(make("strong", line.qty + " × " + line.name));
    top.appendChild(make("span", money(line.price * line.qty)));
    wrap.appendChild(top);
    wrap.appendChild(make("p", describeLine(line), "small"));
    if (line.contains) { wrap.appendChild(make("p", "Contains: " + line.contains, "small")); }
    if (withActions) {
      var actions = make("p", "", "small");
      var edit = make("a", "Edit");
      edit.href = "#customize";
      edit.setAttribute("data-action", "edit");
      edit.setAttribute("data-index", i);
      var remove = make("a", "Remove");
      remove.href = "#cart";
      remove.setAttribute("data-action", "remove");
      remove.setAttribute("data-index", i);
      actions.appendChild(edit);
      actions.appendChild(document.createTextNode(" · "));
      actions.appendChild(remove);
      wrap.appendChild(actions);
    }
    box.appendChild(wrap);
  });
}

/* fill the Subtotal / Tax / Total rows. prefix is "cart", "review" or "conf" */
function fillTotals(prefix, t) {
  $(prefix + "-sub").textContent = money(t.subtotal);
  $(prefix + "-tax").textContent = money(t.tax);
  $(prefix + "-total").textContent = money(t.total);
}

/* header button shows how many items are in the cart */
function updateHeaderButton() {
  var btn = $("order-btn");
  if (!btn) { return; }
  var n = cartTotals(getCart()).count;
  btn.textContent = n ? "Your Order (" + n + ")" : "Your Order";
}

function pad(n) { return (n < 10 ? "0" : "") + n; }
function todayISO() {
  var d = new Date();
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
/* "2026-12-20" -> "December 20, 2026" (built from the parts so the time zone can't shift the day) */
function prettyDate(iso) {
  var p = iso.split("-");
  return new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10))
    .toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" });
}

/* estimated time: blank for "as soon as possible", otherwise now + 30 or 60 minutes */
function etaText(choice) {
  if (choice === "asap") { return ""; }
  var d = new Date(Date.now() + parseInt(choice, 10) * 60000);
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/* ================= DISH OPTIONS (the burger builder and friends) =================
   Each choice is { value, label, extra price, allergens }.  The allergen lists are made-up sample data. */
function opt(value, label, extra, allergens) {
  return { value: value, label: label, extra: extra || 0, allergens: allergens || [] };
}

var DISH_TYPES = {
  burger: {
    always: [],
    groups: [
      { key: "patties", label: "Patties", kind: "radio", hint: "Choose one", def: ["single"], choices: [
        opt("single", "Single patty"), opt("double", "Double stack", 3), opt("triple", "Triple (the big one)", 5.5)] },
      { key: "protein", label: "Protein", kind: "radio", hint: "Choose one", def: ["beef"], choices: [
        opt("beef", "Beef"), opt("chicken", "Grilled chicken"), opt("bean", "Black bean (V)", 0, ["soy", "wheat"])] },
      { key: "bun", label: "Bun", kind: "radio", hint: "Choose one", def: ["brioche"], choices: [
        opt("brioche", "Brioche", 0, ["wheat", "milk", "egg", "sesame"]), opt("wheat", "Wheat", 0, ["wheat", "soy"]),
        opt("lettuce", "Lettuce wrap"), opt("gf", "Gluten-free", 1, ["egg", "soy"])] },
      { key: "cheese", label: "Cheese", kind: "radio", hint: "Choose one", def: ["cheddar"], choices: [
        opt("american", "American", 0, ["milk", "soy"]), opt("cheddar", "Cheddar", 0, ["milk"]), opt("swiss", "Swiss", 0, ["milk"]),
        opt("pepperjack", "Pepper Jack", 0, ["milk"]), opt("none", "No cheese")] },
      { key: "toppings", label: "Toppings", kind: "check", hint: "Free, choose any", def: ["lettuce", "tomato", "onion", "pickles"], choices: [
        opt("lettuce", "Lettuce"), opt("tomato", "Tomato"), opt("onion", "Red onion"), opt("pickles", "Pickles"), opt("jalapenos", "Jalapeños")] },
      { key: "sauces", label: "Sauces", kind: "check", hint: "Free, choose any", def: ["hub"], choices: [
        opt("bbq", "BBQ sauce", 0, ["soy"]), opt("ketchup", "Ketchup"), opt("mustard", "Mustard", 0, ["mustard"]),
        opt("mayo", "Mayo", 0, ["egg", "soy"]), opt("hub", "Hub sauce", 0, ["egg", "soy", "mustard"]),
        opt("ranch", "Ranch", 0, ["milk", "egg"]), opt("buffalo", "Buffalo sauce", 0, ["milk"]), opt("aioli", "Garlic aioli", 0, ["egg"])] },
      { key: "addons", label: "Add-ons", kind: "check", hint: "Choose any", def: [], choices: [
        opt("bacon", "Bacon", 1.75), opt("egg", "Fried egg", 1.25, ["egg"]), opt("avocado", "Avocado", 1.5),
        opt("xcheese", "Extra cheese", 0.75, ["milk"]), opt("rings", "Onion rings", 1.25, ["wheat", "egg"]), opt("mushrooms", "Grilled mushrooms", 1)] }
    ]
  },
  bowl: {
    always: [{ name: "Quinoa base", allergens: ["sesame"] }],
    groups: [
      { key: "size", label: "Size", kind: "radio", hint: "Choose one", def: ["regular"], choices: [opt("regular", "Regular"), opt("large", "Large", 2)] },
      { key: "protein", label: "Protein", kind: "radio", hint: "Choose one", def: ["none"], choices: [
        opt("none", "No protein"), opt("tofu", "Baked tofu", 2, ["soy"]), opt("falafel", "Falafel", 2.5, ["sesame", "soy"])] },
      { key: "dressing", label: "Dressing", kind: "radio", hint: "Choose one", def: ["lemon"], choices: [
        opt("lemon", "Lemon vinaigrette"), opt("ranch", "Ranch", 0, ["milk", "egg"]), opt("balsamic", "Balsamic"), opt("nodress", "No dressing")] },
      { key: "extras", label: "Extras", kind: "check", hint: "Choose any", def: [], choices: [
        opt("avocado", "Avocado", 1.5), opt("feta", "Feta", 1, ["milk"]), opt("xquinoa", "Extra quinoa", 1), opt("chickpeas", "Crispy chickpeas", 1)] }
    ]
  },
  fries: {
    always: [{ name: "Cheese sauce", allergens: ["milk"] }],
    groups: [
      { key: "size", label: "Size", kind: "radio", hint: "Choose one", def: ["regular"], choices: [opt("regular", "Regular"), opt("large", "Large", 2)] },
      { key: "seasoning", label: "Seasoning", kind: "radio", hint: "Choose one", def: ["classic"], choices: [
        opt("classic", "Classic salt"), opt("cajun", "Cajun"), opt("parmesan", "Garlic parmesan", 0, ["milk"])] },
      { key: "dips", label: "Dips", kind: "check", hint: "Choose any", def: [], choices: [
        opt("bbq", "BBQ sauce", 0.5, ["soy"]), opt("ranch", "Ranch", 0.5, ["milk", "egg"]), opt("hub", "Hub sauce", 0.5, ["egg", "soy", "mustard"]),
        opt("honey", "Honey mustard", 0.5, ["mustard"]), opt("aioli", "Garlic aioli", 0.5, ["egg"])] },
      { key: "extras", label: "Extras", kind: "check", hint: "Choose any", def: [], choices: [
        opt("crispyonions", "Crispy onions", 0.75, ["wheat"]), opt("jalapenos", "Jalapeños", 0.75), opt("xsauce", "Extra cheese sauce", 1, ["milk"])] }
    ]
  }
};

var ALLERGEN_ORDER = ["milk", "egg", "wheat", "soy", "sesame", "mustard"];

/* the choices picked inside one group (sel = { groupKey: [values] }) */
function groupSelection(group, sel) {
  var wanted = sel[group.key] || [];
  return group.choices.filter(function (c) { return wanted.indexOf(c.value) !== -1; });
}
/* every picked choice of a dish as { group, choice } pairs */
function chosenList(typeKey, sel) {
  var out = [];
  DISH_TYPES[typeKey].groups.forEach(function (g) {
    groupSelection(g, sel).forEach(function (c) { out.push({ group: g, choice: c }); });
  });
  return out;
}
function extrasTotal(typeKey, sel) {
  var total = 0;
  chosenList(typeKey, sel).forEach(function (p) { total += p.choice.extra; });
  return total;
}
/* every allergen in the dish as picked, in a steady order */
function containsList(typeKey, sel) {
  var found = {};
  DISH_TYPES[typeKey].always.forEach(function (a) { a.allergens.forEach(function (x) { found[x] = true; }); });
  chosenList(typeKey, sel).forEach(function (p) { p.choice.allergens.forEach(function (x) { found[x] = true; }); });
  return ALLERGEN_ORDER.filter(function (k) { return found[k]; });
}
/* ["Double stack", "Beef", "Toppings: Lettuce, Tomato", ...] for the cart */
function buildDetails(typeKey, sel) {
  var details = [];
  DISH_TYPES[typeKey].groups.forEach(function (g) {
    var picked = groupSelection(g, sel).map(function (c) { return c.label; });
    if (!picked.length) { return; }
    details.push(g.kind === "radio" ? picked[0] : g.label + ": " + picked.join(", "));
  });
  return details;
}
/* every option name of a dish type, so the search box can find "bbq" or "avocado" */
function optionWords(typeKey) {
  var words = [];
  DISH_TYPES[typeKey].groups.forEach(function (g) {
    g.choices.forEach(function (c) { words.push(c.label); });
  });
  return words.join(" ");
}

/* ================= MENU PAGE: search, filter, customize, cart ================= */
function setupMenu() {
  if (!$("customize")) { return; }

  /* --- search box + Vegetarian filter --- */
  var items = document.querySelectorAll(".item");
  items.forEach(function (card) {
    var paragraphs = card.querySelectorAll("p");
    card.dataset.search = (card.dataset.name + " " + paragraphs[1].textContent + " " + optionWords(card.dataset.type)).toLowerCase();
  });
  function applyFilters() {
    var q = $("q").value.trim().toLowerCase();
    var vegOnly = $("specific-item-category").checked;
    var shown = 0;
    items.forEach(function (card) {
      var matches = card.dataset.search.indexOf(q) !== -1 && (!vegOnly || card.dataset.veg === "true");
      card.hidden = !matches;
      card.parentNode.hidden = !matches;          /* hide the Bootstrap column too so the grid closes up */
      if (matches) { shown++; }
    });
    $("menu-count").textContent = plural(shown) + " · V vegetarian / VG vegan";
    $("no-results").hidden = shown !== 0;
  }
  $("search-form").addEventListener("submit", function (e) { e.preventDefault(); applyFilters(); });
  $("q").addEventListener("input", applyFilters);
  $("all-items").addEventListener("change", applyFilters);
  $("specific-item-category").addEventListener("change", applyFilters);

  /* --- customize panel (options are drawn from DISH_TYPES above) --- */
  var form = $("customize");
  var typeKey = "burger";
  var current = { name: "Hub Burger", price: 11.5 };   /* the dish shown in the customize panel */

  /* read what is ticked right now: { groupKey: [values] } */
  function readSel() {
    var sel = {};
    DISH_TYPES[typeKey].groups.forEach(function (g) {
      sel[g.key] = [];
      form.querySelectorAll('input[name="' + g.key + '"]:checked').forEach(function (input) { sel[g.key].push(input.value); });
    });
    return sel;
  }
  /* draw the option boxes for the current dish (sel = what to tick, otherwise the defaults) */
  function buildOptions(sel) {
    var box = $("opts");
    box.textContent = "";
    DISH_TYPES[typeKey].groups.forEach(function (g) {
      var chosen = sel && sel[g.key] ? sel[g.key] : g.def;
      var fs = make("fieldset");
      fs.appendChild(make("legend", g.label + " · " + g.hint));
      g.choices.forEach(function (c) {
        var label = make("label");
        var input = document.createElement("input");
        input.type = g.kind === "radio" ? "radio" : "checkbox";
        input.name = g.key;
        input.value = c.value;
        input.checked = chosen.indexOf(c.value) !== -1;
        label.appendChild(input);
        label.appendChild(document.createTextNode(" " + c.label));
        if (c.extra) { label.appendChild(make("span", " +" + money(c.extra), "price")); }
        fs.appendChild(label);
      });
      box.appendChild(fs);
    });
  }
  /* the allergen box beside the options (sample data) */
  function renderAllergy(sel) {
    var list = $("allergy-list");
    list.textContent = "";
    function addRow(name, allergens) {
      var li = make("li");
      li.appendChild(make("strong", name + ": "));
      li.appendChild(document.createTextNode(allergens.map(cap).join(", ") + "."));
      list.appendChild(li);
    }
    DISH_TYPES[typeKey].always.forEach(function (a) { addRow(a.name, a.allergens); });
    chosenList(typeKey, sel).forEach(function (p) {
      if (!p.choice.allergens.length) { return; }
      addRow(p.group.kind === "radio" ? p.group.label + " (" + p.choice.label + ")" : p.choice.label, p.choice.allergens);
    });
    var contains = containsList(typeKey, sel);
    if (!list.children.length) { list.appendChild(make("li", "No common allergens in this build.")); }
    var summary = $("allergy-contains");
    summary.textContent = "";
    if (contains.length) {
      summary.appendChild(make("strong", "Contains: "));
      contains.forEach(function (a) { summary.appendChild(make("span", cap(a), "badge")); });
    }
    $("allergy-title").textContent = "Allergen info · " + current.name;
  }
  function updatePanel() {
    var sel = readSel();
    var each = current.price + extrasTotal(typeKey, sel);
    var qty = parseInt($("qty").value, 10) || 1;
    $("custom-each").textContent = money(each) + " each";
    $("add-btn").textContent = "Add to order · " + money(each * qty);
    renderAllergy(sel);
  }
  function chooseItem(name, type, price, sel) {
    current = { name: name, price: price };
    typeKey = type;
    $("custom-name").textContent = name;
    buildOptions(sel);
    updatePanel();
  }
  items.forEach(function (card) {
    card.querySelector(".btn").addEventListener("click", function () {
      chooseItem(card.dataset.name, card.dataset.type, parseFloat(card.dataset.price));
      $("qty").value = 1;
      $("note").value = "";
      $("add-msg").hidden = true;
      updatePanel();
    });
  });
  form.addEventListener("input", updatePanel);

  /* --- cart panel --- */
  var linesBox = $("cart-lines");
  function renderCart() {
    var cart = getCart();
    var t = cartTotals(cart);
    $("cart-count").textContent = plural(t.count);
    if (cart.length === 0) {
      linesBox.textContent = "";
      linesBox.appendChild(make("p", "Your order is empty. Pick a dish and add it to get started.", "small"));
    } else {
      renderLines(linesBox, cart, true);
    }
    fillTotals("cart", t);
    $("checkout-link").classList.toggle("disabled", cart.length === 0);
    updateHeaderButton();
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();                       /* stay on the page instead of reloading */
    var sel = readSel();
    var qty = parseInt($("qty").value, 10);
    var cart = getCart();
    var newLine = {
      name: current.name,
      type: typeKey,
      base: current.price,
      price: Math.round((current.price + extrasTotal(typeKey, sel)) * 100) / 100,
      qty: qty,
      details: buildDetails(typeKey, sel),
      contains: containsList(typeKey, sel).map(cap).join(", "),
      sel: sel,
      note: $("note").value.trim()
    };
    function sameKey(l) { return l.name + "|" + JSON.stringify(l.sel) + "|" + l.note; }
    var same = cart.filter(function (l) { return l.sel && sameKey(l) === sameKey(newLine); })[0];   /* same dish + same options = just add to the quantity */
    if (same) { same.qty = Math.min(99, same.qty + qty); } else { cart.push(newLine); }
    saveCart(cart);
    renderCart();
    $("add-msg").textContent = "Added " + qty + " × " + current.name + " to your order.";
    $("add-msg").hidden = false;
    chooseItem(current.name, typeKey, current.price);     /* back to the default options for the next one */
    $("qty").value = 1;
    $("note").value = "";
    updatePanel();
    window.location.hash = "cart";
  });

  /* Edit and Remove links inside the cart */
  linesBox.addEventListener("click", function (e) {
    var action = e.target.getAttribute("data-action");
    if (!action) { return; }
    var i = parseInt(e.target.getAttribute("data-index"), 10);
    var cart = getCart();
    if (action === "remove") {
      cart.splice(i, 1);
      saveCart(cart);
      renderCart();
    }
    if (action === "edit") {                  /* put the line back in the form, then remove it from the cart */
      var line = cart[i];
      if (line.sel && line.type) {
        chooseItem(line.name, line.type, line.base, line.sel);
      } else {                                /* a line saved by an older version of the site */
        var card = document.querySelector('.item[data-name="' + line.name + '"]');
        if (card) { chooseItem(card.dataset.name, card.dataset.type, parseFloat(card.dataset.price)); }
      }
      $("note").value = line.note || "";
      $("qty").value = line.qty;
      cart.splice(i, 1);
      saveCart(cart);
      renderCart();
      updatePanel();
    }
  });

  /* Pickup / Delivery choice is remembered for checkout */
  var typeNote = $("cart-note");
  function showOrderType() {
    var delivery = $("delivery").checked;
    typeNote.textContent = delivery
      ? "Delivery to a building or hall on campus. Pick your spot at checkout."
      : "Pickup at The Hub. Choose a pickup time at checkout.";
    store.set("hubOrderType", delivery ? "delivery" : "pickup");
  }
  if (store.get("hubOrderType") === "delivery") { $("delivery").checked = true; }
  $("pickup").addEventListener("change", showOrderType);
  $("delivery").addEventListener("change", showOrderType);
  showOrderType();

  /* the checkout button does nothing while the cart is empty */
  $("checkout-link").addEventListener("click", function (e) {
    if (getCart().length === 0) { e.preventDefault(); }
  });

  chooseItem(current.name, typeKey, current.price);
  renderCart();
}

/* ================= AUTO-FORMATTING for phone, card and expiry ================= */
function digitsOnly(s) { return s.replace(/\D/g, ""); }

/* 1234567890 -> (123)-456-7890   (a leading 1 is dropped when a full +1 number is pasted) */
function formatPhone(raw, isPaste) {
  var d = digitsOnly(raw);
  if (isPaste && d.length === 11 && d.charAt(0) === "1") { d = d.slice(1); }
  d = d.slice(0, 10);
  if (d.length === 0) { return ""; }
  if (d.length <= 3) { return "(" + d; }
  if (d.length <= 6) { return "(" + d.slice(0, 3) + ")-" + d.slice(3); }
  return "(" + d.slice(0, 3) + ")-" + d.slice(3, 6) + "-" + d.slice(6);
}
/* 1234567812345678 -> 1234 5678 1234 5678 */
function formatCard(raw) {
  return digitsOnly(raw).slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
}
/* 1229 -> 12 / 29   (a first digit of 2-9 gets a 0 in front: 3 -> 03) */
function formatExpiry(raw) {
  var d = digitsOnly(raw).slice(0, 4);
  if (d.length === 1 && d > "1") { d = "0" + d; }
  return d.length <= 2 ? d : d.slice(0, 2) + " / " + d.slice(2);
}
function formatDigits(raw) { return digitsOnly(raw).slice(0, 4); }

/* run a formatter every time the person types, keeping the cursor next to the digit they just typed */
function attachFormatter(input, formatter) {
  if (!input) { return; }
  input.addEventListener("input", function (e) {
    var before = input.value;
    var atEnd = input.selectionStart === before.length;
    var digitsBeforeCaret = digitsOnly(before.slice(0, input.selectionStart)).length;
    var after = formatter(before, e.inputType === "insertFromPaste");
    if (after === before) { return; }
    input.value = after;
    var pos = after.length;
    if (!atEnd) {
      pos = 0;
      var seen = 0;
      while (pos < after.length && seen < digitsBeforeCaret) {
        if (/\d/.test(after.charAt(pos))) { seen++; }
        pos++;
      }
    }
    input.setSelectionRange(pos, pos);
  });
}

/* ================= CHECKOUT PAGE: review the order, place it ================= */
function setupCheckout() {
  var form = $("checkout-form");
  if (!form) { return; }

  var cart = getCart();
  var t = cartTotals(cart);
  $("review-count").textContent = plural(t.count);
  if (cart.length === 0) {
    $("review-lines").appendChild(make("p", "Your order is empty.", "small"));
    $("empty-note").hidden = false;
    $("place-btn").disabled = true;
  } else {
    renderLines($("review-lines"), cart, false);
  }
  fillTotals("review", t);
  $("place-btn").textContent = "Place order · " + money(t.total) + " →";

  /* --- auto-formatting --- */
  var cc = $("c-cc");
  var phone = $("c-phone");
  function usNumber() { return cc.value.replace(/\s/g, "") === "+1"; }
  /* +1 gets the (123)-456-7890 format; any other country code gets plain digits */
  function phoneMode() {
    var us = usNumber();
    phone.pattern = us ? "\\([0-9]{3}\\)-[0-9]{3}-[0-9]{4}" : "[0-9][0-9 \\-]{5,18}";
    phone.placeholder = us ? "(123)-456-7890" : "Phone number";
    phone.title = us ? "Enter 10 digits, like (123)-456-7890" : "Enter your phone number";
  }
  attachFormatter(cc, function (raw) { var d = digitsOnly(raw).slice(0, 3); return d ? "+" + d : ""; });
  cc.addEventListener("input", function () { phoneMode(); phone.value = usNumber() ? formatPhone(phone.value) : phone.value; });
  attachFormatter(phone, function (raw, paste) { return usNumber() ? formatPhone(raw, paste) : raw.replace(/[^\d \-]/g, ""); });
  phoneMode();
  attachFormatter($("c-card"), formatCard);
  attachFormatter($("c-exp"), formatExpiry);
  attachFormatter($("c-cvc"), formatDigits);

  /* --- placebo PayPal / Apple Pay buttons (they only explain that this is a demo) --- */
  document.querySelectorAll("[data-pay]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      $("pay-demo").textContent = "Demo only: " + btn.getAttribute("data-pay") + " isn't connected in this class project, so nothing was charged. Use the card form below.";
      $("pay-demo").hidden = false;
    });
  });

  /* --- pickup OR delivery to a campus building --- */
  var loc = $("c-location");
  function showMeet() {
    var o = loc.options[loc.selectedIndex];
    var chosen = loc.value !== "";
    $("meet-info").hidden = !chosen;
    $("walk-advice").hidden = !(chosen && o.getAttribute("data-advice") === "walk");
    if (!chosen) { return; }
    var lobby = o.getAttribute("data-meet") === "lobby";
    var where = lobby ? "the lobby of " + o.text
      : (o.getAttribute("data-spot") || "the entrance of " + o.text);
    $("meet-title").textContent = lobby ? "Meet us in the lobby" : "Meet us at the entrance";
    $("meet-text").textContent = "Be at " + where + " when we arrive. Show your order confirmation on your phone, grab your food, and you're done.";
  }
  function showFulfil() {
    var delivery = form.elements["fulfil"].value === "delivery";
    $("pickup-box").hidden = delivery;
    $("delivery-field").hidden = !delivery;
    loc.required = delivery;
    $("c-meet").required = delivery;
    $("time-label").textContent = delivery ? "Delivery time" : "Pickup time";
    $("c-time").options[0].text = delivery ? "Choose a delivery time" : "Choose an available pickup time";
  }
  form.elements["fulfil"].value = store.get("hubOrderType") || "pickup";
  $("f-pickup").addEventListener("change", showFulfil);
  $("f-delivery").addEventListener("change", showFulfil);
  loc.addEventListener("change", showMeet);
  $("switch-pickup").addEventListener("click", function () {
    $("f-pickup").checked = true;
    store.set("hubOrderType", "pickup");
    showFulfil();
  });
  showFulfil();
  showMeet();

  /* card expiry: month 01-12 and not in the past (the pattern in the HTML only checks the format) */
  var exp = $("c-exp");
  function checkExpiry() {
    var m = /^(\d{2}) ?\/ ?(\d{2})$/.exec(exp.value.trim());
    var msg = "";
    if (m) {
      var month = parseInt(m[1], 10);
      var year = 2000 + parseInt(m[2], 10);
      var now = new Date();
      if (month < 1 || month > 12) { msg = "Month must be 01 to 12."; }
      else if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) { msg = "This card has expired."; }
    }
    exp.setCustomValidity(msg);
  }
  exp.addEventListener("input", checkExpiry);

  form.addEventListener("submit", function (e) {
    e.preventDefault();                       /* the browser has already checked every required field */
    var items = getCart();
    if (items.length === 0) { return; }
    var f = form.elements;
    var totals = cartTotals(items);
    var timeBox = f["time"];
    var delivery = f["fulfil"].value === "delivery";
    var spot = loc.options[loc.selectedIndex];
    var order = {
      number: "#" + (1000 + Math.floor(Math.random() * 9000)),
      first: f["first"].value.trim(),
      last: f["last"].value.trim(),
      email: f["email"].value.trim(),
      phone: f["cc"].value.trim() + " " + f["phone"].value.trim(),
      fulfil: f["fulfil"].value,
      location: delivery ? spot.text : "",
      meet: delivery ? spot.getAttribute("data-meet") : "",
      timeChoice: timeBox.options[timeBox.selectedIndex].text,
      eta: etaText(timeBox.value),
      lines: items,
      subtotal: totals.subtotal,
      tax: totals.tax,
      total: totals.total,
      count: totals.count
    };
    store.set("hubOrder", JSON.stringify(order));
    store.remove("hubCart");     /* cart is emptied once the order is placed */
    window.location.href = "confirmation.html";
  });
}

/* ================= CONFIRMATION PAGE ================= */
function setupConfirmation() {
  if (!$("conf-content")) { return; }
  var saved = store.get("hubOrder");
  if (!saved) {
    $("conf-content").hidden = true;
    $("conf-empty").hidden = false;
    $("conf-title").textContent = "No order yet";
    $("conf-lead").textContent = "Once you place an order, your confirmation shows up here.";
    return;
  }
  var order = JSON.parse(saved);
  var delivery = order.fulfil === "delivery";
  var word = delivery ? "delivery" : "pickup";

  $("conf-title").textContent = "Thanks for purchasing, " + order.first + "!";
  if (order.eta === "") {
    $("conf-lead").textContent = "You picked \"" + order.timeChoice + "\" for " + word +
      ", so the ETA is blank for now. We'll text " + order.phone + " as soon as it's ready.";
  } else {
    $("conf-lead").textContent = "Your " + word + " is estimated for " + order.eta +
      ". We'll text " + order.phone + " if anything changes.";
  }
  $("conf-number").textContent = "Order " + order.number;
  $("conf-name").textContent = order.first + " " + order.last;
  $("conf-contact").textContent = order.email + " · " + order.phone;
  $("conf-fulfil-label").textContent = delivery ? "Delivery to" : "Pickup at";
  $("conf-fulfil").textContent = delivery ? (order.location || order.address) : "The Hub, " + HUB_ADDRESS;
  $("conf-time").textContent = order.timeChoice;
  $("conf-eta").textContent = order.eta === "" ? "Not set yet (blank)" : order.eta;
  $("conf-count").textContent = plural(order.count);
  renderLines($("conf-lines"), order.lines, false);
  fillTotals("conf", order);

  /* delivery: a pass to show the driver, plus the wait rule */
  if (delivery) {
    var lobby = order.meet === "lobby";
    $("conf-handoff").hidden = false;
    $("conf-meet-row").hidden = false;
    $("conf-meet").textContent = lobby ? "The lobby" : "The entrance";
    $("pass-num").textContent = order.number;
    $("pass-name").textContent = order.first + " " + order.last;
    $("pass-where").textContent = (lobby ? "Lobby · " : "Entrance · ") + order.location;
    $("wait-text").textContent = "Your driver waits up to " + WAIT_MINUTES + " minutes. If we don't see you by then, your food gets left somewhere nearby (we'll text you where) and we head back to The Hub.";
  }
}

/* ================= CONTACT + SERVICES FORMS: show a thank-you message ================= */
function setupInquiry(formId, buildReply) {
  var form = $(formId);
  if (!form) { return; }
  var thanks = $("thanks");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = form.elements;
    $("thanks-title").textContent = "Thanks, " + f["name"].value.trim() + "!";
    $("thanks-text").textContent = buildReply(f);
    form.hidden = true;
    thanks.hidden = false;
  });
  $("thanks-reset").addEventListener("click", function () {
    form.reset();
    form.hidden = false;
    thanks.hidden = true;
  });
}

function selectedText(select) { return select.options[select.selectedIndex].text.toLowerCase(); }

setupInquiry("contact-form", function (f) {
  return "We got your message about " + selectedText(f["topic"]) + " and will reply to " +
    f["email"].value.trim() + " within one business day.";
});

setupInquiry("inquiry-form", function (f) {
  var extra = "";
  if (f["date"].value) { extra += " for " + prettyDate(f["date"].value); }
  if (f["guests"].value) { extra += " (about " + f["guests"].value + " guests)"; }
  return "We received your " + selectedText(f["service"]) + " inquiry" + extra +
    ". Someone from The Hub will email " + f["email"].value.trim() + " to talk through the details.";
});

/* events can't be booked in the past */
if ($("s-date")) { $("s-date").min = todayISO(); }

/* ================= GALLERY: All photos / Food filter ================= */
function setupGallery() {
  var grid = document.querySelector(".mosaic");
  if (!grid) { return; }
  function applyFilter() {
    var foodOnly = $("specific-photo-category").checked;
    var shown = 0;
    grid.classList.toggle("filtered", foodOnly);   /* CSS switches to a simple grid when filtered */
    grid.querySelectorAll(".gal").forEach(function (fig) {
      var show = !foodOnly || fig.dataset.food === "true";
      fig.hidden = !show;
      if (show) { shown++; }
    });
    $("photo-count").textContent = "Showing " + shown + " of 6 photos";
  }
  $("all-photos").addEventListener("change", applyFilter);
  $("specific-photo-category").addEventListener("change", applyFilter);
}

/* ================= IMAGES: if an online photo can't load, show the gray placeholder instead ================= */
var PLACEHOLDER = "images/placeholder.svg";
/* every <img data-img="name"> gets its link from IMAGES in images/images.js */
document.querySelectorAll("img[data-img]").forEach(function (img) {
  var link = typeof IMAGES !== "undefined" ? IMAGES[img.getAttribute("data-img")] : "";
  if (link) {
    img.referrerPolicy = "no-referrer";
    img.loading = "lazy";
    img.src = link;
  }
});
function useFallback(img) {
  if (img.getAttribute("src") !== PLACEHOLDER) { img.src = PLACEHOLDER; }
}
document.addEventListener("error", function (e) {
  if (e.target.tagName === "IMG") { useFallback(e.target); }
}, true);                                          /* image errors don't bubble, so listen while the event travels down */
document.querySelectorAll("img").forEach(function (img) {
  if (img.complete && img.naturalWidth === 0) { useFallback(img); }   /* ones that already failed before this script ran */
});

/* ================= run everything ================= */
setupMenu();
setupCheckout();
setupConfirmation();
setupGallery();
updateHeaderButton();
