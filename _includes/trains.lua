-- _includes/trains.lua
-- Dans une .rame, l'auteur choisit la vue de chaque véhicule.
-- .retour inverse l'ordre et remplace chaque dessin par son autre vue.

local opposee = { L = "R", R = "L", a = "b", b = "a" }
local motifs = {
  ["mlgtraffic"]         = "^(.*_)([LR])(%.gif)$",
  ["mlgtraffic-adapted"] = "^(.*)([ab])(%.png)$",
}

local function vehicule(img, retour)
  local dossier = ("/" .. img.src):match("/images/trains/([^/]+)/")
  local motif = motifs[dossier]

  if motif and not img.classes:includes(dossier) then
    img.classes:insert(dossier)
  end

  if not motif then
    error("Dossier inconnu pour cette rame : " .. img.src)
  end

  local base, vue, extension = img.src:match(motif)

  if not vue then
    error("Vue non reconnue : " .. img.src)
  end

  local autre = base .. opposee[vue] .. extension

  if retour then
    img.src, autre = autre, img.src
  end

  img.attributes["data-autre-vue"] = autre

  if quarto then
    quarto.doc.add_resource(autre)
  end

  return img
end

function Div(div)
  if not div.classes:includes("rame") then return end
  local retour = div.classes:includes("retour")
  local rame = pandoc.Inlines({})

  for _, source in ipairs(div.content) do
    -- Pandoc peut transformer une image isolée en figure.
    local bloc = source
    if bloc.t == "Figure" and #bloc.content == 1 then
      bloc = bloc.content[1]
    end
    if bloc.t ~= "Para" and bloc.t ~= "Plain" then
      error("Place les titres et les légendes en dehors de la .rame.")
    end

    for _, el in ipairs(bloc.content) do
      if el.t == "Image" then
        local img = vehicule(el, retour)
        if retour then
          rame:insert(1, img)
        else
          rame:insert(img)
        end
      elseif el.t ~= "Space" and el.t ~= "SoftBreak" and el.t ~= "LineBreak" then
        error("La .rame doit contenir seulement des images. Vérifie les références Markdown.")
      end
    end
  end

  -- Un seul paragraphe, sans espaces entre les dessins.
  div.content = pandoc.Blocks({pandoc.Para(rame)})
  return div
end
